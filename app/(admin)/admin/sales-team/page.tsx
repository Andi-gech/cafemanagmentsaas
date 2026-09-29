"use client";

import { useState, useEffect } from "react";
import { Users, TrendingUp, Link as LinkIcon, Building2 } from "lucide-react";

export default function SalesTeamAdminPage() {
  const [team, setTeam] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/sales-team")
      .then(res => res.json())
      .then(data => {
        if (data.salesTeam) setTeam(data.salesTeam);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <div className="spinner" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white flex items-center gap-2">
          <Users className="text-blue-600" />
          Sales Team Performance
        </h1>
        <p className="text-gray-500 mt-1">Review your sales representatives and their tenant referral metrics.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#1a1a1a] p-4 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-lg">
            <Users size={24} />
          </div>
          <div>
            <div className="text-2xl font-bold">{team.length}</div>
            <div className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Active Reps</div>
          </div>
        </div>
        
        <div className="bg-white dark:bg-[#1a1a1a] p-4 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 rounded-lg">
            <Building2 size={24} />
          </div>
          <div>
            <div className="text-2xl font-bold">{team.reduce((acc, curr) => acc + curr.tenantsReferred, 0)}</div>
            <div className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Total Tenants Referred</div>
          </div>
        </div>

        <div className="bg-white dark:bg-[#1a1a1a] p-4 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 rounded-lg">
            <LinkIcon size={24} />
          </div>
          <div>
            <div className="text-2xl font-bold">{team.reduce((acc, curr) => acc + curr.codesGenerated, 0)}</div>
            <div className="text-xs text-gray-500 uppercase tracking-wide font-semibold">Codes Generated</div>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-[#1a1a1a] rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 dark:bg-black/20 border-b border-gray-200 dark:border-gray-800">
            <tr>
              <th className="px-6 py-4 font-semibold text-gray-600 dark:text-gray-400">Sales Rep</th>
              <th className="px-6 py-4 font-semibold text-gray-600 dark:text-gray-400">Email</th>
              <th className="px-6 py-4 font-semibold text-gray-600 dark:text-gray-400 text-center">Codes Generated</th>
              <th className="px-6 py-4 font-semibold text-gray-600 dark:text-gray-400 text-center">Tenants Referred</th>
              <th className="px-6 py-4 font-semibold text-gray-600 dark:text-gray-400">Joined</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800/50">
            {team.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-8 text-center text-gray-500">
                  No sales representatives found. Send users to /sales to sign up as sales reps.
                </td>
              </tr>
            ) : (
              team.map((rep, idx) => (
                <tr key={idx} className="hover:bg-gray-50 dark:hover:bg-white/5 transition-colors">
                  <td className="px-6 py-4 font-medium text-gray-900 dark:text-gray-100">
                    {rep.name}
                  </td>
                  <td className="px-6 py-4 text-gray-500 dark:text-gray-400">
                    {rep.email}
                  </td>
                  <td className="px-6 py-4 text-center">
                    <span className="inline-flex items-center justify-center min-w-[2rem] px-2 py-1 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 font-bold text-xs">
                      {rep.codesGenerated}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-center">
                    <span className="inline-flex items-center justify-center min-w-[2rem] px-2 py-1 rounded-full bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-400 font-bold text-xs">
                      {rep.tenantsReferred}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-gray-400 text-xs">
                    {new Date(rep.createdAt).toLocaleDateString()}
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
