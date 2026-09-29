"use client";

import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Plus, Copy, CheckCircle2 } from "lucide-react";

export default function SalesDashboard() {
  const [codes, setCodes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    fetchCodes();
  }, []);

  const fetchCodes = async () => {
    try {
      const res = await fetch("/api/sales/codes");
      if (res.ok) {
        const data = await res.json();
        setCodes(data.codes);
      }
    } finally {
      setLoading(false);
    }
  };

  const generateCode = async () => {
    const res = await fetch("/api/sales/codes", { method: "POST" });
    if (res.ok) {
      fetchCodes();
    }
  };

  const copyToClipboard = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopied(code);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Sales Partner Portal</h1>
          <p className="text-gray-500 dark:text-gray-400">Manage your invitation codes and track signups</p>
        </div>
        <button
          onClick={generateCode}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
        >
          <Plus className="w-4 h-4" /> Generate New Code
        </button>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl shadow border border-gray-200 dark:border-gray-700 overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 dark:bg-gray-900/50 border-b border-gray-200 dark:border-gray-700">
            <tr>
              <th className="px-6 py-4 font-medium text-gray-600 dark:text-gray-300">Invitation Code</th>
              <th className="px-6 py-4 font-medium text-gray-600 dark:text-gray-300">Created Date</th>
              <th className="px-6 py-4 font-medium text-gray-600 dark:text-gray-300">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
            {loading ? (
              <tr>
                <td colSpan={3} className="px-6 py-8 text-center text-gray-500">Loading codes...</td>
              </tr>
            ) : codes.length === 0 ? (
              <tr>
                <td colSpan={3} className="px-6 py-8 text-center text-gray-500">No invitation codes generated yet.</td>
              </tr>
            ) : (
              codes.map((code) => (
                <tr key={code.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                  <td className="px-6 py-4">
                    <span className="font-mono font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 px-3 py-1 rounded">
                      {code.code}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-gray-600 dark:text-gray-400">
                    {new Date(code.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4">
                    <button
                      onClick={() => copyToClipboard(code.code)}
                      className="flex items-center gap-2 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
                    >
                      {copied === code.code ? (
                        <><CheckCircle2 className="w-4 h-4 text-green-500" /> Copied!</>
                      ) : (
                        <><Copy className="w-4 h-4" /> Copy Code</>
                      )}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
