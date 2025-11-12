'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { PageSkeleton } from '@/components/ui/page-skeleton';
import {
  CheckCircle,
  XCircle,
  Clock,
  Eye,
  FileText,
  User,
  Users,
  Building,
  Calendar,
  Phone,
  Mail,
  Download,
  Loader2,
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useGetAdminStatsQuery,
  useGetAdminProvidersQuery,
  useUpdateProviderVerificationMutation,
  useGetAdminSettingsQuery,
} from '@/lib/api/adminApi';
import { useGetRecentActivitiesQuery } from '@/lib/api/commonApi';
import { useCurrency } from '@/hooks/useLocalization';
import type { Provider } from '@/types';

export default function AdminPage() {
  const [filter, setFilter] = useState('pending');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [selectedProvider, setSelectedProvider] = useState<Provider | null>(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [isFilterLoading, setIsFilterLoading] = useState(false);

  const { formatCurrency } = useCurrency();
  useGetAdminSettingsQuery(undefined, {
    refetchOnMountOrArgChange: true,
    pollingInterval: 60000,
  });

  const { data: statsData, isLoading: statsLoading } = useGetAdminStatsQuery();
  const {
    data: providersData,
    isLoading: providersLoading,
    refetch: refetchProviders,
  } = useGetAdminProvidersQuery({ status: filter === 'all' ? undefined : filter });
  const { data: activitiesData } = useGetRecentActivitiesQuery({ limit: 10 });
  const [updateProviderVerification] = useUpdateProviderVerificationMutation();

  const stats = statsData?.data || {
    totalUsers: 0,
    totalProviders: 0,
    totalSeekers: 0,
    pendingProviders: 0,
    approvedProviders: 0,
    rejectedProviders: 0,
    totalListings: 0,
    activeListings: 0,
    totalBookings: 0,
    revenue: 0,
  };

  const providers = (providersData?.data || []) as Provider[];
  const activities = activitiesData?.data || [];
  const loading = statsLoading || providersLoading;

  const handleStatusUpdate = async (providerId: string, action: 'verify' | 'unverify') => {
    setActionLoading(action);
    try {
      const status = action === 'verify' ? 'approved' : 'rejected';
      const result = await updateProviderVerification({
        providerId,
        status,
        rejectionReason: action === 'unverify' ? 'Rejected by admin' : undefined,
      }).unwrap();

      if (result.success) {
        setMessage(`Provider ${status} successfully!`);
        setError('');
        if (selectedProvider && selectedProvider._id === providerId) {
          setSelectedProvider({ ...selectedProvider, verificationStatus: status });
        }
        refetchProviders();
        setTimeout(() => handleCloseModal(), 1500);
      } else {
        setError(result.error || `Failed to ${action} provider`);
        setMessage('');
      }
    } catch (err: any) {
      setError(err?.data?.error || err?.message || 'Network error.');
      setMessage('');
    } finally {
      setActionLoading(null);
    }
  };

  const handleViewDetails = (provider: Provider) => {
    setSelectedProvider(provider);
    setShowDetailsModal(true);
    setMessage('');
    setError('');
  };

  const handleCloseModal = () => {
    setShowDetailsModal(false);
    setSelectedProvider(null);
    setMessage('');
    setError('');
    setActionLoading(null);
  };

  const handleFilterChange = (newFilter: string) => {
    if (newFilter !== filter) {
      setIsFilterLoading(true);
      setFilter(newFilter);
      setMessage('');
      setError('');
      setTimeout(() => setIsFilterLoading(false), 300);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'approved':
        return 'bg-green-100 text-green-800';
      case 'rejected':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-yellow-100 text-yellow-800';
    }
  };

  if (loading) return <PageSkeleton type='dashboard' />;

  return (
    <DashboardLayout title='Admin Dashboard'>
      {/* ===== STATS OVERVIEW ===== */}
      <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8'>
        <Card>
          <CardContent className='p-6 flex justify-between'>
            <div>
              <p className='text-sm font-medium text-gray-600'>Total Users</p>
              <p className='text-3xl font-bold text-gray-900'>{stats.totalUsers}</p>
            </div>
            <div className='p-3 bg-blue-100 rounded-full'>
              <Users className='w-6 h-6 text-blue-600' />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className='p-6 flex justify-between'>
            <div>
              <p className='text-sm font-medium text-gray-600'>Providers</p>
              <p className='text-3xl font-bold text-gray-900'>{stats.totalProviders}</p>
              <p className='text-xs text-green-600'>+{stats.pendingProviders} pending</p>
            </div>
            <div className='p-3 bg-green-100 rounded-full'>
              <Building className='w-6 h-6 text-green-600' />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className='p-6 flex justify-between'>
            <div>
              <p className='text-sm font-medium text-gray-600'>Active Listings</p>
              <p className='text-3xl font-bold text-gray-900'>{stats.activeListings}</p>
              <p className='text-xs text-gray-500'>of {stats.totalListings} total</p>
            </div>
            <div className='p-3 bg-purple-100 rounded-full'>
              <FileText className='w-6 h-6 text-purple-600' />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className='p-6 flex justify-between'>
            <div>
              <p className='text-sm font-medium text-gray-600'>Total Bookings</p>
              <p className='text-3xl font-bold text-gray-900'>{stats.totalBookings}</p>
              <p className='text-xs text-blue-600'>{formatCurrency(stats.revenue)} revenue</p>
            </div>
            <div className='p-3 bg-yellow-100 rounded-full'>
              <Calendar className='w-6 h-6 text-yellow-600' />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ===== PROVIDER VERIFICATION ===== */}
      <div className='mb-6'>
        <h2 className='text-2xl font-bold mb-2'>Provider Verification</h2>
        <p className='text-gray-600'>Review and approve provider applications</p>
      </div>

      {message && (
        <div className='mb-6 p-4 bg-green-100 border border-green-400 text-green-700 rounded'>
          {message}
        </div>
      )}
      {error && (
        <div className='mb-6 p-4 bg-red-100 border border-red-400 text-red-700 rounded'>
          {error}
        </div>
      )}

      {/* FILTER BUTTONS */}
      <div className='flex gap-1 bg-gray-100 p-1 rounded-lg w-fit mb-6'>
        {['pending', 'approved', 'rejected', 'all'].map(status => (
          <button
            key={status}
            onClick={() => handleFilterChange(status)}
            disabled={isFilterLoading || providersLoading}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              filter === status
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            } ${(isFilterLoading || providersLoading) && 'opacity-50 cursor-not-allowed'}`}
          >
            {status.charAt(0).toUpperCase() + status.slice(1)}
          </button>
        ))}
      </div>

      {/* ===== PROVIDERS LIST ===== */}
      <div className='grid grid-cols-1 gap-6'>
        {providers.map(provider => (
          <Card key={provider._id}>
            <CardHeader>
              <div className='flex items-center justify-between'>
                <div>
                  <CardTitle>{provider.name}</CardTitle>
                  <CardDescription>{provider.email}</CardDescription>
                </div>
                <Badge className={getStatusColor(provider.verificationStatus)}>
                  {provider.verificationStatus}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className='flex gap-3 pt-4 border-t'>
                {provider.verificationStatus === 'pending' && (
                  <>
                    <Button
                      size='sm'
                      onClick={() => handleStatusUpdate(provider._id, 'verify')}
                      disabled={actionLoading === 'verify'}
                      className='bg-green-600 hover:bg-green-700'
                    >
                      <CheckCircle className='w-4 h-4 mr-1' />
                      Approve
                    </Button>
                    <Button
                      size='sm'
                      variant='destructive'
                      onClick={() => handleStatusUpdate(provider._id, 'unverify')}
                      disabled={actionLoading === 'unverify'}
                    >
                      <XCircle className='w-4 h-4 mr-1' />
                      Reject
                    </Button>
                  </>
                )}
                <Button size='sm' variant='outline' onClick={() => handleViewDetails(provider)}>
                  <Eye className='w-4 h-4 mr-1' /> View Details
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* ===== PROVIDER DETAILS MODAL ===== */}
      <Dialog open={showDetailsModal} onOpenChange={open => !open && handleCloseModal()}>
        <DialogContent className='max-w-4xl max-h-[90vh] overflow-y-auto'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2'>
              <User className='w-5 h-5' /> Provider Verification Details
            </DialogTitle>
            <DialogDescription>
              Review provider information and verification documents
            </DialogDescription>
          </DialogHeader>

          {selectedProvider && (
            <div className='space-y-6'>
              {message && (
                <div className='p-4 bg-green-100 border border-green-400 text-green-700 rounded'>
                  {message}
                </div>
              )}
              {error && (
                <div className='p-4 bg-red-100 border border-red-400 text-red-700 rounded'>
                  {error}
                </div>
              )}

              <Card>
                <CardHeader>
                  <CardTitle className='flex justify-between'>
                    <span>Basic Information</span>
                    <Badge className={getStatusColor(selectedProvider.verificationStatus)}>
                      {selectedProvider.verificationStatus}
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                    <p>
                      <strong>Name:</strong> {selectedProvider.name}
                    </p>
                    <p>
                      <strong>Email:</strong> {selectedProvider.email}
                    </p>
                    <p>
                      <strong>Phone:</strong> {selectedProvider.phone || 'Not provided'}
                    </p>
                    <p>
                      <strong>Joined:</strong>{' '}
                      {new Date(selectedProvider.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className='flex items-center gap-2'>
                    <Building className='w-5 h-5' /> Business Info
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p>
                    <strong>Name:</strong> {selectedProvider.businessName || 'Not provided'}
                  </p>
                  <p>
                    <strong>Address:</strong> {selectedProvider.businessAddress || 'Not provided'}
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>
                    <FileText className='w-5 h-5 inline-block mr-1' /> Documents
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {selectedProvider.verificationDocuments.length === 0 ? (
                    <p className='text-gray-500 text-center py-4'>No documents uploaded</p>
                  ) : (
                    selectedProvider.verificationDocuments.map((doc, i) => (
                      <div key={i} className='border rounded-lg p-4 mb-3'>
                        <div className='flex justify-between'>
                          <div>
                            <p className='font-medium'>{doc.type}</p>
                            <p className='text-sm text-gray-600'>
                              Uploaded {new Date(doc.uploadedAt).toLocaleDateString()}
                            </p>
                            <Badge className={`mt-1 ${getStatusColor(doc.status)}`}>
                              {doc.status}
                            </Badge>
                          </div>
                          <div className='flex gap-2'>
                            <Button
                              size='sm'
                              variant='outline'
                              onClick={() => window.open(doc.fileUrl, '_blank')}
                            >
                              <Eye className='w-4 h-4 mr-1' /> View
                            </Button>
                            <Button
                              size='sm'
                              variant='outline'
                              onClick={() => {
                                const a = document.createElement('a');
                                a.href = doc.fileUrl;
                                a.download = doc.fileName;
                                a.click();
                              }}
                            >
                              <Download className='w-4 h-4 mr-1' /> Download
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              {selectedProvider.verificationStatus === 'pending' && (
                <div className='flex justify-end gap-3 pt-4 border-t'>
                  <Button variant='outline' onClick={handleCloseModal}>
                    Cancel
                  </Button>
                  <Button
                    variant='destructive'
                    onClick={() => handleStatusUpdate(selectedProvider._id, 'unverify')}
                    disabled={actionLoading !== null}
                  >
                    {actionLoading === 'unverify' ? (
                      <Loader2 className='w-4 h-4 mr-1 animate-spin' />
                    ) : (
                      <XCircle className='w-4 h-4 mr-1' />
                    )}
                    Reject
                  </Button>
                  <Button
                    className='bg-green-600 hover:bg-green-700'
                    onClick={() => handleStatusUpdate(selectedProvider._id, 'verify')}
                    disabled={actionLoading !== null}
                  >
                    {actionLoading === 'verify' ? (
                      <Loader2 className='w-4 h-4 mr-1 animate-spin' />
                    ) : (
                      <CheckCircle className='w-4 h-4 mr-1' />
                    )}
                    Approve
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
