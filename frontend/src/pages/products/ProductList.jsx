import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Snackbar, Alert } from '@mui/material';
import { DataGrid } from '@mui/x-data-grid';
import TGSelect from '../../components/TGSelect';
import { api } from '../../utils/api';
import { useTGAlert } from '../../components/TGAlert';

export default function ProductList() {
  const [rows, setRows] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
    console.log('selectedIds at render:', selectedIds);
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const alertApi = useTGAlert();
  const location = useLocation();
  const navigate = useNavigate();
  const [toast, setToast] = useState({ open: false, msg: '', severity: 'success' });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await api.get('/products', { params: { page: 1, limit: 1000 } });
        if (active) setRows(res.data.items || []);
      } catch (err) {
        // Gracefully handle API errors so the page doesn't crash
        console.error('Failed to load products', err);
        if (active) setToast({ open: true, msg: err?.response?.data?.message || 'Failed to load products', severity: 'error' });
      }
    })();
    return () => { active = false; };
  }, []);

  // Show toast passed via navigation state then clear it
  useEffect(() => {
    const s = location.state;
    if (s?.toast?.msg) {
      setToast({ open: true, msg: s.toast.msg, severity: s.toast.severity || 'success' });
      // Clear state so it doesn't reappear on back/forward
      navigate(location.pathname, { replace: true });
    }
  }, [location.state, location.pathname, navigate]);

  // Initialize category filter from URL (?category=...)
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const cat = params.get('category') || '';
    setCategoryFilter(cat);
    setPage(1);
  }, [location.search]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(r => {
      const matchesQuery = !q || r.name?.toLowerCase().includes(q) || r.category?.toLowerCase().includes(q);
      const matchesCategory = !categoryFilter || r.category === categoryFilter;
      return matchesQuery && matchesCategory;
    });
  }, [rows, query]);


  const sorted = useMemo(() => {
    const copy = [...filtered];
    copy.sort((a, b) => {
      const dir = sortDir === 'asc' ? 1 : -1;
      let va = a[sortBy];
      let vb = b[sortBy];
      if (sortBy === 'price') { va = Number(va); vb = Number(vb); }
      if (sortBy === 'createdAt') { va = new Date(va).getTime(); vb = new Date(vb).getTime(); }
      if (va < vb) return -1 * dir;
      if (va > vb) return 1 * dir;
      return 0;
    });
    return copy;
  }, [filtered, sortBy, sortDir]);

  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const current = sorted.slice((page - 1) * pageSize, page * pageSize);

  // DataGrid expects `id` field
  const dgRows = sorted.map(r => ({ ...r, id: r._id }));
  if (dgRows.length) {
    console.log('Sample dgRow:', dgRows[0]);
  }

  const toggle = (id) => {
    const next = new Set(selectedIds);
    next.has(id) ? next.delete(id) : next.add(id);
    setSelectedIds(Array.from(next));
  };

  const allChecked = current.length && current.every(r => selectedIds.includes(r._id));
  const toggleAll = () => {
    let next;
    if (allChecked) {
      next = selectedIds.filter(id => !current.some(r => r._id === id));
    } else {
      const currentIds = current.map(r => r._id);
      next = Array.from(new Set([...selectedIds, ...currentIds]));
    }
    setSelectedIds(next);
  };

  // MUI DataGrid selection handler: normalize incoming selection shape and log details
  const handleSelectionChange = (newSelection, details) => {
    console.log('onRowSelectionModelChange raw:', newSelection, 'details:', details);
    let ids = [];
    if (Array.isArray(newSelection)) {
      ids = newSelection;
    } else if (newSelection instanceof Set) {
      ids = Array.from(newSelection);
    } else if (newSelection && typeof newSelection === 'object') {
      // MUI may pass an object with an `ids` Set/array or `selectionModel`.
      const pick = (val) => {
        if (!val) return [];
        if (Array.isArray(val)) return val;
        if (val instanceof Set) return Array.from(val);
        // Some iterable (Map keys, etc.)
        try { return Array.from(val); } catch (e) { return []; }
      };
      ids = pick(newSelection.ids) || pick(newSelection.selectionModel) || pick(newSelection.rowSelectionModel) || [];
    }
    console.log('Normalized Selected row ids:', ids);
    setSelectedIds(ids);
  };

  const bulkDelete = async () => {
    if (!selectedIds.length) return;
    const ok = await alertApi.confirm(`Delete ${selectedIds.length} products?`, { title: 'Confirm Delete', variant: 'warning', confirmText: 'Delete', cancelText: 'Cancel' });
    if (!ok) return;
    try {
      // Debug: log selectedIds and try to coerce valid IDs
      console.log('bulkDelete - selectedIds (raw):', selectedIds);
      const coerced = selectedIds.map(s => {
        if (!s) return s;
        if (typeof s === 'string') return s;
        if (typeof s === 'number') return String(s);
        if (typeof s === 'object') {
          if (s.id) return s.id;
          if (s._id) return s._id;
          // If it's a nested object like {id: {toString:()=>...}} try toString
          try { return String(s); } catch (e) { return null; }
        }
        return null;
      });
      console.log('bulkDelete - coerced ids:', coerced);
      const validIds = coerced.filter(id => typeof id === 'string' && /^[a-fA-F0-9]{24}$/.test(id));
      if (!validIds.length) {
        console.warn('bulkDelete - no valid ObjectId strings found. coerced:', coerced);
        setToast({ open: true, msg: 'No valid products selected.', severity: 'warning' });
        return;
      }
      await api.delete('/products', { data: { ids: validIds } });
      // Try to refetch; if refetch fails, remove deleted ids locally so UI still updates
      try {
        const res = await api.get('/products', { params: { page: 1, limit: 1000 } });
        setRows(res.data.items || []);
      } catch (e) {
        setRows(prev => prev.filter(r => !selectedIds.includes(r._id)));
      }
      setSelectedIds([]);
      setPage(1);
      await alertApi.alert('Product deleted, stored in trash', { title: 'Success', variant: 'success' });
    } catch (err) {
      setToast({ open: true, msg: err?.response?.data?.message || 'Failed to delete products', severity: 'error' });
    }
  };

  const deleteOne = async (id) => {
    const ok = await alertApi.confirm('Delete this product?', { title: 'Confirm Delete', variant: 'warning', confirmText: 'Delete', cancelText: 'Cancel' });
    if (!ok) return;
    try {
      await api.delete('/products', { data: { ids: [id] } });
      try {
        const res = await api.get('/products', { params: { page: 1, limit: 1000 } });
        setRows(res.data.items || []);
      } catch (e) {
        console.warn('Refetch after deleteOne failed, updating local rows', e);
        setRows(prev => prev.filter(r => r._id !== id));
      }
      setSelectedIds((prev) => prev.filter(pid => pid !== id));
      setPage(1);
      await alertApi.alert('Product deleted, stored in trash', { title: 'Success', variant: 'success' });
    } catch (err) {
      console.error('Delete failed', err);
      const serverMsg = err?.response?.data?.message || err?.response?.data || err?.message;
      console.debug('DeleteOne server response', err?.response?.data);
      setToast({ open: true, msg: serverMsg || 'Failed to delete product', severity: 'error' });
    }
  };

  const headerCell = (key, label) => (
    <th scope="col" className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-300">
      <button className="inline-flex items-center gap-1 hover:text-gray-900 dark:hover:text-gray-100" onClick={() => {
        if (sortBy === key) setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
        else { setSortBy(key); setSortDir('asc'); }
      }}>
        {label}
        {sortBy === key && (
          <span className="text-gray-400">{sortDir === 'asc' ? '▲' : '▼'}</span>
        )}
      </button>
    </th>
  );

  return (
    <div className="space-y-4">
      {categoryFilter && (
        <div className="flex items-center justify-between rounded-md border border-gray-200 bg-white px-4 py-2 text-sm text-gray-700 shadow-sm dark:border-gray-800 dark:bg-gray-900 dark:text-gray-200">
          <div>Category: <span className="font-medium">{categoryFilter}</span></div>
          <button
            onClick={() => navigate('/admin/products')}
            className="rounded-md border border-gray-300 px-2 py-1 text-xs hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800"
          >Clear</button>
        </div>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-center">
        <h2 className="text-lg font-semibold">Products</h2>
        <div className="flex gap-2 sm:justify-end">
            <Link to="/admin/products/new" className="inline-flex items-center justify-center rounded-md bg-indigo-600 px-3 py-2 text-white shadow-default hover:bg-indigo-700">New Product</Link>
            <button
              type="button"
              onClick={bulkDelete}
              disabled={selectedIds.length === 0}
              aria-label={`Delete selected (${selectedIds.length})`}
              className={`inline-flex items-center justify-center rounded-md bg-rose-600 p-2 text-white shadow-default hover:bg-rose-700 ${selectedIds.length === 0 ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-5 w-5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 7h12M9 7v10a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2V7M10 7V5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v2" />
              </svg>
            </button>
          </div>
      </div>

      
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-center">
        <input
          value={query}
          onChange={(e)=>{ setQuery(e.target.value); setPage(1); }}
          placeholder="Search name or category…"
          className="block w-full sm:max-w-xs md:max-w-sm lg:max-w-md rounded-md px-3 py-2 text-sm focus:ring-indigo-500"
        />
        <div className="flex items-center gap-2 text-sm text-gray-600 sm:justify-end">
          <span>{total} items</span>
        </div>
      </div>

      <div className="overflow-hidden rounded-sm border border-gray-200 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-900">
        <div style={{ width: '100%' }}>
          <DataGrid
            autoHeight
            rows={dgRows}
            page={Math.max(0, page - 1)}
            pageSize={pageSize}
            pageSizeOptions={[10, 20, 50, 100]}
            pagination
            paginationMode="client"
            checkboxSelection={true}
            disableSelectionOnClick
            disableColumnMenu
            sortingMode="client"
            onPageChange={(p) => setPage(p + 1)}
            onPageSizeChange={(n) => { setPageSize(n); setPage(1); }}
            onRowSelectionModelChange={handleSelectionChange}
            // Do NOT set selectionModel prop
            sortModel={[{ field: sortBy, sort: sortDir }]}
            onSortModelChange={(model) => {
              const m = model && model[0];
              if (m) {
                setSortBy(m.field);
                setSortDir(m.sort || 'asc');
              } else {
                setSortBy('createdAt');
                setSortDir('desc');
              }
            }}
            columns={[
              {
                field: 'createdAt',
                headerName: 'Created',
                flex: 1,
                renderCell: (params) => {
                  const v = params?.row?.createdAt;
                  if (!v) return '';
                  const d = new Date(v);
                  return isNaN(d.getTime()) ? v : d.toLocaleDateString();
                },
              },
              { field: 'name', headerName: 'Name', flex: 2 },
              { field: 'category', headerName: 'Category', flex: 1 },
              {
                field: 'price',
                headerName: 'Price',
                flex: 1,
                valueGetter: (params) => {
                  const v = params?.row?.price;
                  return typeof v === 'number' ? v : (v ? Number(v) : 0);
                },
                valueFormatter: (params) => {
                  const v = params?.value;
                  return typeof v === 'number' ? `₱${v.toFixed(2)}` : v ?? '';
                },
                renderCell: (params) => {
                  const raw = params?.row?.price ?? params?.value;
                  if (raw === null || raw === undefined || raw === '') return '';
                  const num = typeof raw === 'number' ? raw : Number(raw || 0);
                  return `₱${Number.isNaN(num) ? '' : num.toFixed(2)}`;
                }
              },
              {
                field: 'photos',
                headerName: 'Photos',
                sortable: false,
                renderCell: (params) => (
                  <div className="flex -space-x-2">
                    {(params.row.photos || []).slice(0,3).map((p, idx) => (
                      <img key={p?.url ?? idx} src={p.url} alt="" className="h-8 w-8 rounded object-cover ring-2 ring-white dark:ring-gray-900" />
                    ))}
                  </div>
                ),
                flex: 1,
              },
              {
                field: 'actions',
                headerName: '',
                sortable: false,
                renderCell: (params) => (
                  <div className="inline-flex items-center gap-3">
                    <Link to={`/admin/products/${params.row._id}/edit`} className="text-indigo-600 hover:text-indigo-800 text-sm">Edit</Link>
                    <button onClick={() => deleteOne(params.row._id)} className="text-rose-600 hover:text-rose-800 text-sm">Delete</button>
                  </div>
                ),
                width: 140,
              }
            ]}
            getRowId={(row) => row.id}
            localeText={{ noRowsLabel: 'No products found.' }}
          />
        </div>
      </div>

      {/* Bulk delete is available in the header (trash icon) — duplicate button removed */}

      <Snackbar
        open={toast.open}
        autoHideDuration={3000}
        onClose={() => setToast(t => ({ ...t, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert onClose={() => setToast(t => ({ ...t, open: false }))} severity={toast.severity} variant="filled" sx={{ width: '100%' }}>
          {toast.msg}
        </Alert>
      </Snackbar>
    </div>
  );
}
