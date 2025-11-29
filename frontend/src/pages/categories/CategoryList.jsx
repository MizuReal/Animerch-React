import { useEffect, useState, useMemo } from 'react';
import { api } from '../../utils/api';
import { useNavigate } from 'react-router-dom';
import { useTGAlert } from '../../components/TGAlert';
import { DataGrid } from '@mui/x-data-grid';
import { Box, Chip, IconButton, Tooltip, Button } from '@mui/material';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import EditIcon from '@mui/icons-material/Edit';

export default function CategoryList() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const alertApi = useTGAlert();

  const fetchCategories = async () => {
    try {
      const { data } = await api.get('/categories');
      setCategories(data.categories || []);
    } catch (e) {
      console.error('Failed to fetch categories:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const handleToggle = async (id, currentStatus) => {
    const action = currentStatus ? 'deactivate' : 'activate';
    const confirmed = await alertApi.confirm(
      `Are you sure you want to ${action} this category?`,
      { title: 'Confirm Action', confirmText: 'Yes', cancelText: 'No' }
    );
    if (!confirmed) return;

    try {
      const { data } = await api.patch(`/categories/${id}/toggle`);
      setCategories((prev) => prev.map((c) => (c._id === id ? data.category : c)));
      await alertApi.alert(data.message, { variant: 'success' });
    } catch (e) {
      await alertApi.alert(e.response?.data?.message || 'Failed to toggle category', { variant: 'error' });
    }
  };

  const rows = useMemo(() => categories.map((c) => ({ id: c._id, ...c })), [categories]);

  const columns = useMemo(() => [
    { field: 'name', headerName: 'Name', flex: 1, minWidth: 150 },
    {
      field: 'description',
      headerName: 'Description',
      flex: 2,
      minWidth: 200,
      renderCell: (params) => (
        <span className="text-sm text-gray-600 dark:text-gray-400">
          {params.value || <i className="text-gray-400">No description</i>}
        </span>
      ),
    },
    {
      field: 'isActive',
      headerName: 'Status',
      width: 120,
      sortable: false,
      renderCell: (params) => (
        <Chip
          size="small"
          label={params.value ? 'Active' : 'Inactive'}
          color={params.value ? 'success' : 'default'}
          variant={params.value ? 'filled' : 'outlined'}
        />
      ),
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 140,
      sortable: false,
      align: 'right',
      headerAlign: 'right',
      renderCell: (params) => {
        const row = params.row;
        return (
          <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
            <Tooltip title={row.isActive ? 'Deactivate' : 'Activate'}>
              <IconButton
                size="small"
                onClick={async (e) => {
                  e.stopPropagation();
                  await handleToggle(row.id, row.isActive);
                }}
                color={row.isActive ? 'default' : 'success'}
              >
                {row.isActive ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
              </IconButton>
            </Tooltip>
            <Tooltip title="Edit">
              <IconButton
                size="small"
                onClick={(e) => {
                  e.stopPropagation();
                  navigate(`/admin/categories/edit/${row.id}`);
                }}
                color="primary"
              >
                <EditIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>
        );
      },
    },
  ], [navigate]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-sm text-gray-500 dark:text-gray-400">Loading categories...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Categories</h2>
        <Button
          variant="contained"
          color="primary"
          size="small"
          onClick={() => navigate('/admin/categories/create')}
        >
          Add Category
        </Button>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-lg border border-gray-200 bg-white p-8 text-center dark:border-gray-700 dark:bg-gray-900">
          <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
          </svg>
          <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-white">No categories</h3>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Get started by creating a new category.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-900">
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
        </div>
      )}
    </div>
  );
}
