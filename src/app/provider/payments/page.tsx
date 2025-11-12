'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import DashboardLayout from '@/components/layout/DashboardLayout';
import VerificationRequired from '@/components/ui/verification-required';
import { PageSkeleton } from '@/components/ui/page-skeleton';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useGetCurrentUserQuery } from '@/lib/api/authApi';
import {
  useGetPaymentDataQuery,
  useGetStripeAccountStatusQuery,
  useSetupStripeAccountMutation,
  useRequestPayoutMutation,
} from '@/lib/api/providerApi';
import { useGetAdminSettingsQuery } from '@/lib/api/adminApi';
import {
  CreditCard,
  DollarSign,
  TrendingUp,
  Clock,
  Download,
  ArrowUpCircle,
  ArrowDownCircle,
  Wallet,
  AlertTriangle,
  ExternalLink,
  Loader2,
} from 'lucide-react';
import { format } from 'date-fns';
import type { Provider } from '@/types';
import { useCurrency } from '@/hooks/useLocalization'; // ✅ Import currency hook

export default function ProviderPaymentsPage() {
  const router = useRouter();
  const [filterType, setFilterType] = useState<string>('all');
  const [payoutAmount, setPayoutAmount] = useState<string>('');

  // ✅ Currency formatter
  const { formatCurrency, currencySymbol } = useCurrency();

  const { data: userResponse } = useGetCurrentUserQuery();
  const { data: stripeAccountResponse, isLoading: accountLoading } =
    useGetStripeAccountStatusQuery();
  const { data: paymentDataResponse, isLoading: paymentLoading } = useGetPaymentDataQuery({
    type: 'summary',
  });
  const { data: transactionsResponse } = useGetPaymentDataQuery({ type: 'transactions' });
  const { data: settingsResponse } = useGetAdminSettingsQuery(undefined, {
    // ✅ Automatically refresh currency after admin updates settings
    refetchOnMountOrArgChange: true,
    pollingInterval: 60000, // refetch every 1 minute for live updates
  });

  const [setupStripeAccount, { isLoading: settingUpAccount }] = useSetupStripeAccountMutation();
  const [requestPayout, { isLoading: requestingPayout }] = useRequestPayoutMutation();

  const user = userResponse?.data?.user as Provider;
  const stripeAccount = stripeAccountResponse?.data;
  const paymentData = paymentDataResponse?.data;
  const transactions = transactionsResponse?.data;
  const settings = settingsResponse?.data;
  const platformFee = settings?.booking?.bookingFee || 3;

  if (!user || user.role !== 'provider') {
    router.push('/dashboard');
    return null;
  }

  if (user.verificationStatus !== 'approved') {
    return (
      <DashboardLayout title='Payments & Earnings'>
        <VerificationRequired
          title='Provider Verification Required'
          description='You must be verified to access payment information and withdraw earnings.'
          verificationStatus={user.verificationStatus as any}
        />
      </DashboardLayout>
    );
  }

  const handleSetupStripe = async () => {
    try {
      const result = await setupStripeAccount().unwrap();
      if (result.success && result.data?.onboardingUrl) {
        window.open(result.data.onboardingUrl, '_blank');
      } else {
        alert('Failed to get Stripe onboarding URL. Please try again.');
      }
    } catch (error: any) {
      const errorMessage = error?.data?.error || error?.message || 'Unknown error occurred';
      alert(`Failed to setup Stripe account: ${errorMessage}`);
    }
  };

  const handleRequestPayout = async () => {
    if (!payoutAmount || parseFloat(payoutAmount) <= 0) return;
    try {
      await requestPayout({
        amount: parseFloat(payoutAmount),
        method: 'standard',
      }).unwrap();
      setPayoutAmount('');
    } catch (error) {
      console.error('Failed to request payout:', error);
    }
  };

  const getTransactionIcon = (type: string) =>
    type === 'earning' || type === 'payment' ? (
      <ArrowUpCircle className='w-5 h-5 text-green-600' />
    ) : (
      <ArrowDownCircle className='w-5 h-5 text-red-600' />
    );

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      completed: { variant: 'default', label: 'Completed' },
      succeeded: { variant: 'default', label: 'Completed' },
      pending: { variant: 'secondary', label: 'Pending' },
      processing: { variant: 'secondary', label: 'Processing' },
      failed: { variant: 'destructive', label: 'Failed' },
      canceled: { variant: 'outline', label: 'Canceled' },
    };

    const config = statusConfig[status as keyof typeof statusConfig] || {
      variant: 'outline',
      label: status,
    };
    return <Badge variant={config.variant as any}>{config.label}</Badge>;
  };

  if (accountLoading || paymentLoading) return <PageSkeleton type='payments' />;

  // Stripe setup required
  if (!stripeAccount?.hasAccount) {
    return (
      <DashboardLayout title='Payments & Earnings'>
        <Card>
          <CardHeader>
            <CardTitle className='flex items-center'>
              <CreditCard className='w-5 h-5 mr-2' /> Setup Payment Account
            </CardTitle>
            <CardDescription>
              Connect your Stripe account to receive payments from bookings
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={handleSetupStripe} disabled={settingUpAccount} size='lg'>
              {settingUpAccount ? (
                <>
                  <Loader2 className='w-4 h-4 mr-2 animate-spin' /> Setting up...
                </>
              ) : (
                <>
                  <ExternalLink className='w-4 h-4 mr-2' /> Setup Stripe Account
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      </DashboardLayout>
    );
  }

  // Stripe verification incomplete
  if (!stripeAccount?.chargesEnabled) {
    return (
      <DashboardLayout title='Payments & Earnings'>
        <Card>
          <CardHeader>
            <CardTitle className='flex items-center'>
              <AlertTriangle className='w-5 h-5 mr-2 text-yellow-600' />
              Complete Account Verification
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className='text-sm text-yellow-700'>
              Account Status: {stripeAccount?.accountStatus || 'Pending'}
            </p>
            <Button onClick={handleSetupStripe} size='lg' className='mt-4'>
              <ExternalLink className='w-4 h-4 mr-2' /> Complete Verification
            </Button>
          </CardContent>
        </Card>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title='Payments & Earnings'>
      <div className='space-y-6'>
        {/* Header */}
        <div className='flex items-center justify-between'>
          <div>
            <h1 className='text-2xl font-bold text-gray-900'>Payments & Earnings</h1>
            <p className='text-gray-600'>Track your earnings and payment history</p>
            <p className='text-xs text-gray-500 mt-1'>All values shown in {currencySymbol}.</p>
          </div>

          {paymentData?.balance?.available > 0 && (
            <div className='flex items-center space-x-2'>
              <Input
                type='number'
                placeholder='Amount'
                value={payoutAmount}
                onChange={e => setPayoutAmount(e.target.value)}
                className='w-32'
              />
              <Button onClick={handleRequestPayout} disabled={requestingPayout || !payoutAmount}>
                {requestingPayout ? (
                  <>
                    <Loader2 className='w-4 h-4 mr-2 animate-spin' /> Processing...
                  </>
                ) : (
                  <>
                    <Wallet className='w-4 h-4 mr-2' /> Request Payout
                  </>
                )}
              </Button>
            </div>
          )}
        </div>

        {/* Payment Summary Cards */}
        <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6'>
          <Card>
            <CardHeader className='flex flex-row items-center justify-between pb-2'>
              <CardTitle className='text-sm font-medium'>Available Balance</CardTitle>
              <Wallet className='h-4 w-4 text-green-600' />
            </CardHeader>
            <CardContent>
              <div className='text-2xl font-bold text-green-600'>
                {formatCurrency(paymentData?.balance?.available || 0)}
              </div>
              <p className='text-xs text-muted-foreground'>Ready for withdrawal</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className='flex flex-row items-center justify-between pb-2'>
              <CardTitle className='text-sm font-medium'>This Month</CardTitle>
              <TrendingUp className='h-4 w-4 text-blue-600' />
            </CardHeader>
            <CardContent>
              <div className='text-2xl font-bold'>
                {formatCurrency(paymentData?.earnings?.thisMonth || 0)}
              </div>
              <p className='text-xs text-muted-foreground'>Monthly earnings</p>
              <div className='mt-2 text-xs text-blue-600'>After {platformFee}% platform fee</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className='flex flex-row items-center justify-between pb-2'>
              <CardTitle className='text-sm font-medium'>Pending</CardTitle>
              <Clock className='h-4 w-4 text-yellow-600' />
            </CardHeader>
            <CardContent>
              <div className='text-2xl font-bold text-yellow-600'>
                {formatCurrency(paymentData?.balance?.pending || 0)}
              </div>
              <p className='text-xs text-muted-foreground'>Processing payments</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className='flex flex-row items-center justify-between pb-2'>
              <CardTitle className='text-sm font-medium'>Total Earnings</CardTitle>
              <DollarSign className='h-4 w-4 text-purple-600' />
            </CardHeader>
            <CardContent>
              <div className='text-2xl font-bold'>
                {formatCurrency(paymentData?.earnings?.total || 0)}
              </div>
              <p className='text-xs text-muted-foreground'>All-time earnings</p>
              <div className='mt-2 text-xs text-purple-600'>
                Platform fee deducted:{' '}
                {formatCurrency(
                  Math.round(
                    ((paymentData?.earnings?.total || 0) * platformFee) / (100 - platformFee)
                  )
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Transactions */}
        <Card>
          <CardHeader>
            <CardTitle className='flex items-center'>
              <Clock className='w-5 h-5 mr-2' /> Transaction History
            </CardTitle>
            <CardDescription>Your recent earnings and payouts</CardDescription>
          </CardHeader>
          <CardContent>
            {paymentData?.recentPayments?.map((payment: any) => (
              <div
                key={payment._id}
                className='flex items-center justify-between p-4 border rounded-lg mb-2'
              >
                <div className='flex items-center space-x-4'>
                  {getTransactionIcon(payment.paymentType || 'earning')}
                  <div>
                    <p className='font-medium text-gray-900'>
                      {payment.paymentType === 'rent'
                        ? 'Rent Payment'
                        : payment.paymentType === 'security_deposit'
                          ? 'Security Deposit'
                          : 'Booking Payment'}
                    </p>
                    <p className='text-sm text-gray-500'>
                      {format(new Date(payment.createdAt), 'PPP')}
                    </p>
                  </div>
                </div>
                <div className='flex items-center space-x-4'>
                  <p className='font-semibold text-green-600'>
                    +{formatCurrency(payment.amount || 0)}
                  </p>
                  {getStatusBadge(payment.status)}
                </div>
              </div>
            ))}

            {paymentData?.recentPayouts?.map((payout: any) => (
              <div
                key={payout._id}
                className='flex items-center justify-between p-4 border rounded-lg mb-2'
              >
                <div className='flex items-center space-x-4'>
                  {getTransactionIcon('payout')}
                  <div>
                    <p className='font-medium text-gray-900'>Payout to Bank Account</p>
                    <p className='text-sm text-gray-500'>
                      {format(new Date(payout.createdAt), 'PPP')}
                    </p>
                  </div>
                </div>
                <div className='flex items-center space-x-4'>
                  <p className='font-semibold text-red-600'>
                    -{formatCurrency(payout.amount || 0)}
                  </p>
                  {getStatusBadge(payout.status)}
                </div>
              </div>
            ))}

            {!paymentData?.recentPayments?.length && !paymentData?.recentPayouts?.length && (
              <div className='text-center py-8 text-gray-500'>
                <DollarSign className='w-12 h-12 mx-auto mb-4 text-gray-400' />
                <p>No transactions found. Start receiving bookings to see payments here.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
