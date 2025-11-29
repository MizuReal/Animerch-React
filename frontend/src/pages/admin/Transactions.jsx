import { useEffect, useMemo, useState } from 'react';
import { api } from '../../utils/api';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Chip,
  Stack,
  Button,
  Snackbar,
  Alert,
  CircularProgress,
} from '@mui/material';
import { LocalShipping, DoneAll, Cancel } from '@mui/icons-material';
import { DataGrid } from '@mui/x-data-grid';

export default function Transactions() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState({ open: false, msg: '', severity: 'success' });

  const fetchData = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/transactions', { params: { page: 1, limit: 100 } });
      setItems(data.items || []);
    } catch (e) {
      setToast({ open: true, msg: e?.response?.data?.message || 'Failed to load orders', severity: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const onUpdate = async (id, statusLabel) => {
    try {
      const statusMap = { Delivered: 'delivered', Shipped: 'shipped', Cancelled: 'cancelled' };
      const { data } = await api.patch(`/transactions/${id}/status`, { status: statusMap[statusLabel] });
      setItems((prev) => prev.map((t) => (t._id === id ? { ...t, status: data.transaction.status } : t)));
      const emailed = data.emailSent ? ' Email notification sent.' : '';
      setToast({ open: true, msg: `Order updated to ${statusLabel}.${emailed}`, severity: 'success' });
    } catch (e) {
      setToast({ open: true, msg: e?.response?.data?.message || 'Failed to update order', severity: 'error' });
    }
  };

  const statusChip = (status) => {
    const map = {
      pending: { label: 'PENDING', color: 'warning' },
      paid: { label: 'PAID', color: 'info' },
      shipped: { label: 'SHIPPED', color: 'info' },
      completed: { label: 'DELIVERED', color: 'success' },
      cancelled: { label: 'CANCELLED', color: 'error' },
    };
    const s = map[status] || { label: status?.toUpperCase?.() || 'UNKNOWN', color: 'default' };
    return <Chip size="small" color={s.color} label={s.label} />;
  };

  const allowedActions = (status) => {
    if (status === 'completed' || status === 'cancelled') return [];
    if (status === 'shipped') return ['Delivered', 'Cancelled'];
    return ['Shipped', 'Delivered', 'Cancelled'];
  };

  const rows = useMemo(() => items.map((r) => ({ id: r._id, ...r })), [items]);

  const columns = useMemo(() => [
    {
      field: 'order',
      headerName: 'Order',
      width: 160,
      sortable: false,
      renderCell: (params) => `#${String(params.row.id).slice(-8).toUpperCase()}`,
    },
    {
      field: 'customer',
      headerName: 'Customer',
      flex: 1.5,
      minWidth: 200,
      renderCell: (params) => (
        <div>
          <div>{params.row.userInfo?.username || '—'}</div>
          <Typography variant="caption" color="text.secondary">{params.row.userInfo?.email}</Typography>
        </div>
      ),
    },
    {
      field: 'totalAmount',
      headerName: 'Total',
      width: 120,
      sortable: false,
      align: 'right',
      headerAlign: 'right',
      renderCell: (params) => `₱${Number(params.value || params.row.totalAmount || 0).toFixed(2)}`,
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 140,
      sortable: false,
      renderCell: (params) => statusChip(params.value),
    },
    {
      field: 'createdAt',
      headerName: 'Placed',
      width: 220,
      sortable: false,
      renderCell: (params) => new Date(params.value || params.row.createdAt).toLocaleString(),
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 340,
      sortable: false,
      align: 'center',
      headerAlign: 'center',
      renderCell: (params) => {
        const row = params.row;
        return (
          <Stack direction="row" spacing={1} justifyContent="center" sx={{ width: '100%' }}>
            {allowedActions(row.status).includes('Shipped') && (
              <Button size="small" variant="outlined" startIcon={<LocalShipping />} onClick={(e) => { e.stopPropagation(); onUpdate(row.id, 'Shipped'); }}>
                Shipped
              </Button>
            )}
            {allowedActions(row.status).includes('Delivered') && (
              <Button
                size="small"
                variant="contained"
                color="success"
                startIcon={<DoneAll />}
                disabled={row.status !== 'shipped'}
                onClick={(e) => { e.stopPropagation(); onUpdate(row.id, 'Delivered'); }}
                title={row.status !== 'shipped' ? 'Mark as shipped before delivering' : 'Mark as delivered'}
              >
                Delivered
              </Button>
            )}
            {allowedActions(row.status).includes('Cancelled') && (
              <Button size="small" variant="outlined" color="error" startIcon={<Cancel />} onClick={(e) => { e.stopPropagation(); onUpdate(row.id, 'Cancelled'); }}>
                Cancel
              </Button>
            )}
          </Stack>
        );
      },
    },
  ], []);

  return (
    <Box>
      <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>Orders</Typography>
      <Card elevation={2}>
        <CardContent>
          {loading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
              <CircularProgress />
            </Box>
          ) : (
            <div style={{ width: '100%' }}>
              <DataGrid
                rows={rows}
                columns={columns}
                autoHeight
                density="comfortable"
                pageSizeOptions={[5, 10, 25]}
                initialState={{ pagination: { paginationModel: { pageSize: 10, page: 0 } } }}
                disableColumnMenu
                disableSelectionOnClick
                getRowId={(row) => row.id}
              />
            </div>
          )}
        </CardContent>
      </Card>
      <Snackbar open={toast.open} autoHideDuration={4000} onClose={() => setToast((t) => ({ ...t, open: false }))} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert onClose={() => setToast((t) => ({ ...t, open: false }))} severity={toast.severity} sx={{ width: '100%' }}>
          {toast.msg}
        </Alert>
      </Snackbar>
    </Box>
  );
}
