"use client";

import { useState, useEffect } from "react";
import { UserMinus, UserPlus, KeyRound } from "lucide-react";

export default function StaffManagement() {
  const [staff, setStaff] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPin, setNewPin] = useState("");
  const [newRole, setNewRole] = useState("waiter");

  const fetchStaff = async () => {
    setLoading(true);
    const res = await fetch("/api/staff");
    if (res.ok) {
      const data = await res.json();
      setStaff(data.staff || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchStaff();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newName,
        username: newUsername,
        password: newPassword,
        pin: newPin,
        role: newRole,
      }),
    });
    if (res.ok) {
      setIsAdding(false);
      setNewName("");
      setNewUsername("");
      setNewPassword("");
      setNewPin("");
      fetchStaff();
    }
  };

  const handleRemove = async (id: string) => {
    if (!confirm("Are you sure you want to remove this staff member?")) return;
    const res = await fetch(`/api/staff/${id}`, { method: "DELETE" });
    if (res.ok) {
      fetchStaff();
    }
  };

  const handleChangePin = async (id: string) => {
    const newPinInput = prompt("Enter new 4-digit PIN:");
    if (!newPinInput || newPinInput.length !== 4) return;
    const res = await fetch(`/api/staff/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin: newPinInput }),
    });
    if (res.ok) {
      fetchStaff();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Mobile App Staff Members</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">Manage waitstaff and kitchen users for the mobile app.</p>
        </div>
        <button
          onClick={() => setIsAdding(!isAdding)}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 text-sm font-medium"
        >
          {isAdding ? "Cancel" : <><UserPlus className="w-4 h-4" /> Add Staff</>}
        </button>
      </div>

      {isAdding && (
        <form onSubmit={handleAdd} className="bg-gray-50 dark:bg-gray-800/50 p-4 rounded-lg border border-gray-200 dark:border-gray-700 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          <input
            required
            type="text"
            placeholder="Name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="px-3 py-2 border rounded dark:bg-gray-900 dark:border-gray-700 dark:text-white"
          />
          <input
            required
            type="text"
            placeholder="Username"
            value={newUsername}
            onChange={(e) => setNewUsername(e.target.value)}
            className="px-3 py-2 border rounded dark:bg-gray-900 dark:border-gray-700 dark:text-white"
          />
          <input
            required
            type="text"
            placeholder="Password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="px-3 py-2 border rounded dark:bg-gray-900 dark:border-gray-700 dark:text-white"
          />
          <input
            required
            type="text"
            maxLength={4}
            placeholder="4-Digit PIN"
            value={newPin}
            onChange={(e) => setNewPin(e.target.value)}
            className="px-3 py-2 border rounded dark:bg-gray-900 dark:border-gray-700 dark:text-white"
          />
          <div className="flex gap-2">
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value)}
              className="flex-1 px-3 py-2 border rounded dark:bg-gray-900 dark:border-gray-700 dark:text-white"
            >
              <option value="waiter">Waiter</option>
              <option value="kitchen">Kitchen</option>
            </select>
            <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700">Save</button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="text-center py-8 text-gray-500">Loading staff...</div>
      ) : staff.length === 0 ? (
        <div className="text-center py-8 text-gray-500 border border-dashed border-gray-300 dark:border-gray-700 rounded-lg">
          No mobile app staff members found.
        </div>
      ) : (
        <div className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 dark:bg-gray-800/50">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Username</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium">PIN</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700 bg-white dark:bg-gray-900">
              {staff.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 text-gray-900 dark:text-white">{s.name}</td>
                  <td className="px-4 py-3 text-gray-500 dark:text-gray-400">{s.username}</td>
                  <td className="px-4 py-3 text-gray-500 dark:text-gray-400 capitalize">{s.role}</td>
                  <td className="px-4 py-3">
                    <span className="font-mono bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded">
                      {s.pin}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => handleChangePin(s.id)}
                      className="text-blue-600 hover:text-blue-800 dark:text-blue-400 mr-4"
                      title="Change PIN"
                    >
                      <KeyRound className="w-4 h-4 inline" />
                    </button>
                    <button
                      onClick={() => handleRemove(s.id)}
                      className="text-red-600 hover:text-red-800 dark:text-red-400"
                      title="Remove Staff"
                    >
                      <UserMinus className="w-4 h-4 inline" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
