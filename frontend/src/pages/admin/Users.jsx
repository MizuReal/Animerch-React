import { useEffect, useState, useMemo } from 'react';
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
  Select,
  MenuItem,
} from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';

export default function Users() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState({ open: false, msg: '', severity: 'success' });

  const fetchData = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/users', { params: { page: 1, limit: 100 } });
      setItems(data.items || []);
    } catch (e) {
      setToast({ open: true, msg: e?.response?.data?.message || 'Failed to load users', severity: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const updateRole = async (id, role) => {
    try {
      const { data } = await api.patch(`/admin/users/${id}/role`, { role });
      setItems(prev => prev.map(u => u._id === id ? { ...u, role: data.user.role } : u));
      setToast({ open: true, msg: `Role updated to ${role}.`, severity: 'success' });
    } catch (e) {
      setToast({ open: true, msg: e?.response?.data?.message || 'Failed to update role', severity: 'error' });
    }
  };

  const updateActive = async (id, active) => {
    try {
      const { data } = await api.patch(`/admin/users/${id}/active`, { active });
      setItems(prev => prev.map(u => u._id === id ? { ...u, active: data.user.active } : u));
      setToast({ open: true, msg: active ? 'User activated.' : 'User deactivated.', severity: 'success' });
    } catch (e) {
      setToast({ open: true, msg: e?.response?.data?.message || 'Failed to update status', severity: 'error' });
    }
  };

  const statusChip = (active) => active ? (
    <Chip size="small" color="success" label="ACTIVE" />
  ) : (
    <Chip size="small" color="default" label="INACTIVE" />
  );

  const rows = useMemo(() => items.map(u => ({ id: u._id, ...u })), [items]);

  const columns = useMemo(() => [
    { field: 'username', headerName: 'User', flex: 1, minWidth: 150 },
    { field: 'email', headerName: 'Email', flex: 1.5, minWidth: 200 },
    {
      field: 'role',
      headerName: 'Role',
      width: 140,
      sortable: false,
      renderCell: (params) => {
        const row = params.row;
        return (
          <Select
            size="small"
            value={row.role}
            onChange={(e) => updateRole(row.id, e.target.value)}
            onClick={(e) => e.stopPropagation()}
            sx={{ minWidth: 100 }}
          >
            <MenuItem value="user">user</MenuItem>
            <MenuItem value="admin">admin</MenuItem>
          </Select>
        );
      }
    },
    {
      field: 'active',
      headerName: 'Status',
      width: 120,
      sortable: false,
      renderCell: (params) => statusChip(!!params.row.active),
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 200,
      sortable: false,
      align: 'right',
      headerAlign: 'center',
      renderCell: (params) => {
        const row = params.row;
        return (
          <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ width: '100%' }}>
            {row.active ? (
              <Button size="small" variant="outlined" color="warning" onClick={(e) => { e.stopPropagation(); updateActive(row.id, false); }}>
                Deactivate
              </Button>
            ) : (
              <Button size="small" variant="contained" color="success" onClick={(e) => { e.stopPropagation(); updateActive(row.id, true); }}>
                Activate
              </Button>
            )}
          </Stack>
        );
      }
    }
  ], []);

  return (
    <Box>
      <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>Users</Typography>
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
