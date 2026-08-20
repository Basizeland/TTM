import { useEffect, useState, type FormEvent } from 'react';
import { apiClient, type StaffRole, type StaffUser } from '../api/client';

interface UserManagerProps {
  initialUsers?: StaffUser[];
  createUser?: (username: string, password: string, role: StaffRole) => Promise<StaffUser>;
}

export function UserManager({ initialUsers, createUser = (username, password, role) => apiClient.createStaffUser(username, password, role) }: UserManagerProps) {
  const [users, setUsers] = useState<StaffUser[]>(initialUsers ?? []);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<StaffRole>('technician');
  const [loading, setLoading] = useState(initialUsers === undefined);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialUsers !== undefined) return;
    let cancelled = false;
    apiClient.listUsers()
      .then((result) => { if (!cancelled) setUsers(result); })
      .catch((loadError) => { if (!cancelled) setError(loadError instanceof Error ? loadError.message : 'Failed to load users'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [initialUsers]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const created = await createUser(username, password, role);
      setUsers((current) => [...current, created].sort((a, b) => a.username.localeCompare(b.username)));
      setUsername('');
      setPassword('');
      setRole('technician');
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Failed to create user');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-6">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-800">Staff Accounts</h2>
        <p className="text-gray-500">Create local accounts and assign the minimum role each staff member needs.</p>
      </div>

      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <h3 className="text-lg font-semibold mb-4">Add staff member</h3>
        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="new-staff-username" className="block text-sm font-medium text-gray-700 mb-1">New username</label>
            <input id="new-staff-username" value={username} onChange={(event) => setUsername(event.target.value)} minLength={1} maxLength={100} required autoComplete="off" className="w-full border rounded-lg px-3 py-2" />
          </div>
          <div>
            <label htmlFor="new-staff-role" className="block text-sm font-medium text-gray-700 mb-1">Role</label>
            <select id="new-staff-role" value={role} onChange={(event) => setRole(event.target.value as StaffRole)} className="w-full border rounded-lg px-3 py-2">
              <option value="viewer">Viewer — read only</option>
              <option value="technician">Technician — operational updates</option>
              <option value="manager">Manager — records and configuration</option>
              <option value="admin">Administrator — staff accounts and all access</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="new-staff-password" className="block text-sm font-medium text-gray-700 mb-1">Temporary password</label>
            <input id="new-staff-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={12} required autoComplete="new-password" className="w-full border rounded-lg px-3 py-2" />
            <p className="text-xs text-gray-500 mt-1">At least 12 characters. Share it securely.</p>
          </div>
          {error && <div role="alert" className="md:col-span-2 bg-red-50 text-red-700 rounded-lg p-3 text-sm">{error}</div>}
          <div className="md:col-span-2">
            <button type="submit" disabled={submitting} className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-60">
              {submitting ? 'Creating…' : 'Create staff account'}
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="px-4 py-3 bg-gray-50 border-b font-semibold">Existing staff</div>
        {loading ? (
          <div className="p-6 text-gray-500">Loading staff accounts…</div>
        ) : users.length === 0 ? (
          <div className="p-6 text-gray-500">No staff accounts found.</div>
        ) : (
          <div className="divide-y">
            {users.map((staff) => (
              <div key={staff.id} className="px-4 py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="font-medium text-gray-800">{staff.username}</div>
                  <div className="text-xs text-gray-500">{staff.active === false ? 'Inactive' : 'Active'}</div>
                </div>
                <span className="capitalize text-xs font-medium bg-blue-100 text-blue-700 rounded-full px-2.5 py-1">{staff.role}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
