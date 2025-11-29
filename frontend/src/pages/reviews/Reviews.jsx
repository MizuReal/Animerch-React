import { useEffect, useMemo, useState } from 'react';
import { api } from '../../utils/api';
import { useTGAlert } from '../../components/TGAlert';
import { Box, Typography, TextField, Chip, Button, Stack, CircularProgress } from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';

export default function Reviews() {
  const [rows, setRows] = useState([]);
  const [query, setQuery] = useState('');
  const alertApi = useTGAlert();

  const fetchRows = async () => {
    const res = await api.get('/reviews', { params: { page: 1, limit: 1000 } });
    setRows(res.data.items || []);
  };

  useEffect(() => { fetchRows(); }, []);

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return rows.filter(r => !q || r.product?.name?.toLowerCase().includes(q) || r.user?.name?.toLowerCase().includes(q) || String(r.rating).includes(q));
  }, [rows, query]);

  const remove = async (id) => {
    const ok = await alertApi.confirm('Delete this review?', {
      title: 'Confirm Delete',
      confirmText: 'Delete',
      cancelText: 'Cancel',
      variant: 'warning',
    });
    if (!ok) return;
    await api.delete(`/reviews/${id}`);
    await fetchRows();
    await alertApi.alert('Review deleted.', { title: 'Success', variant: 'success' });
  };

  const approve = async (id) => {
    await api.patch(`/reviews/${id}/approve`);
    await fetchRows();
  };

  const rowsForGrid = useMemo(() => filtered.map(r => ({ id: r._id, ...r })), [filtered]);

  const columns = [
    { field: 'createdAt', headerName: 'Date', width: 220, sortable: false, renderCell: (p) => new Date(p.value || p.row.createdAt).toLocaleString() },
    { field: 'product', headerName: 'Product', flex: 1.5, minWidth: 200, sortable: false, renderCell: (p) => p.row.product?.name || '—' },
    { field: 'user', headerName: 'User', flex: 1, minWidth: 160, sortable: false, renderCell: (p) => p.row.user?.name || p.row.user?.email || '—' },
    { field: 'rating', headerName: 'Rating', width: 100, sortable: false, renderCell: (p) => p.value },
    { field: 'approved', headerName: 'Approved', width: 120, sortable: false, renderCell: (p) => (p.value ? <Chip size="small" color="success" label="Yes" /> : <Chip size="small" color="warning" label="Pending" />) },
    { field: 'comment', headerName: 'Comment', flex: 2, minWidth: 200, sortable: false, renderCell: (p) => p.value || '—' },
    {
      field: 'actions', headerName: '', width: 220, sortable: false, align: 'right', headerAlign: 'right', renderCell: (p) => (
        <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ width: '100%' }}>
          {!p.row.approved && (
            <Button size="small" variant="contained" color="success" onClick={(e) => { e.stopPropagation(); approve(p.row.id); }}>Approve</Button>
          )}
          <Button size="small" variant="outlined" color="error" onClick={(e) => { e.stopPropagation(); remove(p.row.id); }}>Delete</Button>
        </Stack>
      )
    }
  ];

  return (
    <Box className="space-y-4">
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr', gap: 12, alignItems: 'center', '@media (min-width:600px)': { gridTemplateColumns: '1fr auto' } }}>
        <Typography variant="h6">User Reviews</Typography>
        <TextField value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search product/user/rating" size="small" />
      </Box>

      <div className="overflow-hidden rounded-sm border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-900">
        {rowsForGrid.length === 0 ? (
          <Box sx={{ p: 6, textAlign: 'center' }}>
            {rows.length === 0 ? (
              <Typography variant="body2" color="text.secondary">Loading reviews...</Typography>
            ) : (
              <Typography variant="body2" color="text.secondary">No reviews.</Typography>
            )}
          </Box>
        ) : (
          <div style={{ width: '100%' }}>
            <DataGrid
              rows={rowsForGrid}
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
      </div>
    </Box>
  );
}
