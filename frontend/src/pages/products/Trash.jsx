import { useEffect, useMemo, useState } from 'react';
import { api } from '../../utils/api';
import { useTGAlert } from '../../components/TGAlert';
import { Box, Typography, Button, Stack, Card, CardContent, CircularProgress } from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';

export default function Trash() {
  const [rows, setRows] = useState([]);
  const [selectionModel, setSelectionModel] = useState([]);
  const [loading, setLoading] = useState(true);
  const alertApi = useTGAlert();

  const fetchRows = async () => {
    setLoading(true);
    try {
      const res = await api.get('/products', { params: { page: 1, limit: 1000, deleted: true } });
      setRows(res.data.items || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchRows(); }, []);

  const restore = async (id) => {
    await api.put(`/products/${id}/restore`);
    await fetchRows();
    setSelectionModel((prev) => prev.filter((x) => x !== id));
    await alertApi.alert('Product restored from trash', { title: 'Success', variant: 'success' });
  };

  const bulkPurge = async () => {
    if (!selectionModel.length) return;
    const ok = await alertApi.confirm(`Permanently delete ${selectionModel.length} products? This cannot be undone.`, { title: 'Permanently Delete', variant: 'danger', confirmText: 'Delete', cancelText: 'Cancel' });
    if (!ok) return;
    await api.delete('/products/purge', { data: { ids: selectionModel } });
    await fetchRows();
    setSelectionModel([]);
    await alertApi.alert('Selected products have been permanently deleted.', { title: 'Success', variant: 'success' });
  };

  const purgeOne = async (id) => {
    const ok = await alertApi.confirm('Permanently delete this product? This cannot be undone.', { title: 'Permanently Delete', variant: 'danger', confirmText: 'Delete', cancelText: 'Cancel' });
    if (!ok) return;
    await api.delete(`/products/${id}/purge`);
    await fetchRows();
    setSelectionModel((prev) => prev.filter((x) => x !== id));
    await alertApi.alert('Product has been permanently deleted.', { title: 'Success', variant: 'success' });
  };

  const rowsForGrid = useMemo(() => rows.map((r) => ({ id: r._id, ...r })), [rows]);

  const columns = useMemo(() => [
    {
      field: 'deletedAt',
      headerName: 'Deleted',
      width: 220,
      sortable: false,
      renderCell: (p) => p.value ? new Date(p.value).toLocaleString() : '—',
    },
    { field: 'name', headerName: 'Name', flex: 1, minWidth: 200 },
    { field: 'category', headerName: 'Category', width: 160 },
    {
      field: 'price',
      headerName: 'Price',
      width: 120,
      sortable: false,
      align: 'right',
      headerAlign: 'right',
      renderCell: (p) => `₱${p.value?.toFixed?.(2) ?? p.value}`,
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 180,
      sortable: false,
      align: 'center',
      headerAlign: 'center',
      renderCell: (p) => (
        <Stack direction="row" spacing={1} justifyContent="center" sx={{ width: '100%' }}>
          <Button size="small" onClick={(e) => { e.stopPropagation(); restore(p.row.id); }}>Restore</Button>
          <Button size="small" color="error" onClick={(e) => { e.stopPropagation(); purgeOne(p.row.id); }}>Purge</Button>
        </Stack>
      ),
    },
  ], [restore, purgeOne]);

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h6" fontWeight={700}>Trash</Typography>
      </Box>

      <Card elevation={2}>
        <CardContent>
          {loading ? (
            <Box sx={{ p: 6, textAlign: 'center' }}>
              <CircularProgress />
            </Box>
          ) : rowsForGrid.length === 0 ? (
            <Box sx={{ p: 6, textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary">Trash is empty.</Typography>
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
                checkboxSelection
                onRowSelectionModelChange={(newSelection) => {
                  let ids = [];
                  if (Array.isArray(newSelection)) ids = newSelection;
                  else if (newSelection instanceof Set) ids = Array.from(newSelection);
                  else if (newSelection && typeof newSelection === 'object') {
                    const pick = (val) => {
                      if (!val) return [];
                      if (Array.isArray(val)) return val;
                      if (val instanceof Set) return Array.from(val);
                      try { return Array.from(val); } catch (e) { return []; }
                    };
                    ids = pick(newSelection.ids) || pick(newSelection.selectionModel) || pick(newSelection.rowSelectionModel) || [];
                  }
                  setSelectionModel(ids);
                }}
                getRowId={(row) => row.id}
              />
            </div>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
