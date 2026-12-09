'use client';

import { useEffect, useState } from 'react';
import { BarChart3, Clock, MessageSquareReply, TrendingUp } from 'lucide-react';

interface AnalyticsData {
  funnel: {
    totalCompanies: number;
    contacted: number;
    replied: number;
    positiveReplies: number;
    interviewsOrAssessments: number;
    opportunitiesFound: number;
    replyRatePct: number;
    avgDaysToReply: number | null;
  };
  byCategory: Array<{
    code: string;
    name: string;
    total: number;
    contacted: number;
    replied: number;
    interviews: number;
  }>;
  byChannel: Array<{ channel: string; sent: number; positiveReplies: number }>;
  byOpeningType: Array<{ label: string; total: number; contacted: number; replied: number }>;
  byResumeVersion: Array<{
    label: string;
    companies: number;
    contacted: number;
    replied: number;
    interviews: number;
  }>;
  byPitchAngle: Array<{
    label: string;
    companies: number;
    contacted: number;
    replied: number;
    interviews: number;
  }>;
}

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/analytics')
      .then((r) => r.json())
      .then((json) => setData(json))
      .finally(() => setLoading(false));
  }, []);

  const f = data?.funnel;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-white">
          Outreach Funnel & Claude Strategy Analytics
        </h1>
        <p className="text-sm text-neutral-400">
          Measure reply rates across categories, outreach channels, and your Claude-tailored resume versions & pitch angles.
        </p>
      </div>

      {loading && !data ? (
        <div className="rounded-lg border border-neutral-800 bg-neutral-950 p-10 text-center text-sm text-neutral-400">
          Computing analytics...
        </div>
      ) : (
        <>
          {/* Funnel Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-lg border border-neutral-800 bg-neutral-950 p-4">
              <div className="text-xs text-neutral-400">Researched</div>
              <div className="mt-1.5 text-2xl font-semibold text-white">
                {f?.totalCompanies ?? 0}
              </div>
            </div>
            <div className="rounded-lg border border-neutral-800 bg-neutral-950 p-4">
              <div className="text-xs text-neutral-400">Contacted</div>
              <div className="mt-1.5 text-2xl font-semibold text-neutral-300">
                {f?.contacted ?? 0}
              </div>
            </div>
            <div className="rounded-lg border border-neutral-800 bg-neutral-950 p-4">
              <div className="flex items-center justify-between text-xs text-neutral-400">
                <span>Replied</span>
                <MessageSquareReply className="h-3.5 w-3.5 text-neutral-500" />
              </div>
              <div className="mt-1.5 text-2xl font-semibold text-emerald-400">
                {f?.replied ?? 0}
              </div>
              <div className="text-[11px] text-neutral-500">
                {f?.replyRatePct ?? 0}% of contacted
              </div>
            </div>
            <div className="rounded-lg border border-neutral-800 bg-neutral-950 p-4">
              <div className="text-xs text-neutral-400">Interviews / Assessments</div>
              <div className="mt-1.5 text-2xl font-semibold text-sky-400">
                {f?.interviewsOrAssessments ?? 0}
              </div>
            </div>
            <div className="rounded-lg border border-neutral-800 bg-neutral-950 p-4">
              <div className="flex items-center justify-between text-xs text-neutral-400">
                <span>Opportunities</span>
                <TrendingUp className="h-3.5 w-3.5 text-neutral-500" />
              </div>
              <div className="mt-1.5 text-2xl font-semibold text-emerald-300">
                {f?.opportunitiesFound ?? 0}
              </div>
            </div>
            <div className="rounded-lg border border-neutral-800 bg-neutral-950 p-4">
              <div className="flex items-center justify-between text-xs text-neutral-400">
                <span>Avg Time to Reply</span>
                <Clock className="h-3.5 w-3.5 text-neutral-500" />
              </div>
              <div className="mt-1.5 text-2xl font-semibold text-white">
                {f?.avgDaysToReply !== null && f?.avgDaysToReply !== undefined
                  ? `${f.avgDaysToReply}d`
                  : '—'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Category Conversion Table */}
            <section className="rounded-lg border border-neutral-800 bg-neutral-950 p-4">
              <div className="mb-3 flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-neutral-300" />
                <h2 className="text-sm font-semibold text-white">
                  Conversion by Category
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-neutral-800 text-neutral-400">
                      <th className="py-2 pr-3">Category</th>
                      <th className="py-2 pr-3">Total</th>
                      <th className="py-2 pr-3">Contacted</th>
                      <th className="py-2 pr-3">Replied</th>
                      <th className="py-2 pr-3">Reply %</th>
                      <th className="py-2">Interviews</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-800">
                    {data?.byCategory.map((row) => {
                      const pct =
                        row.contacted > 0
                          ? Math.round((row.replied / row.contacted) * 100)
                          : 0;
                      return (
                        <tr key={row.code}>
                          <td className="py-2 pr-3">
                            <span className="font-mono text-[11px] text-neutral-300">
                              {row.code}
                            </span>
                          </td>
                          <td className="py-2 pr-3 text-neutral-200">{row.total}</td>
                          <td className="py-2 pr-3 text-neutral-300">{row.contacted}</td>
                          <td className="py-2 pr-3 text-emerald-400">{row.replied}</td>
                          <td className="py-2 pr-3 text-neutral-300">{pct}%</td>
                          <td className="py-2 text-sky-400">{row.interviews}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Channels & Opening Type */}
            <section className="space-y-4">
              <div className="rounded-lg border border-neutral-800 bg-neutral-950 p-4">
                <h2 className="mb-3 text-sm font-semibold text-white">
                  Outreach Channel Activity
                </h2>
                {!data || data.byChannel.length === 0 ? (
                  <p className="text-xs text-neutral-500">
                    No logged outreach activities yet.
                  </p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {data.byChannel.map((ch) => (
                      <div
                        key={ch.channel}
                        className="flex items-center justify-between rounded border border-neutral-800 bg-black px-3 py-2"
                      >
                        <span className="font-medium text-neutral-200">{ch.channel}</span>
                        <span className="text-neutral-400">
                          <strong className="text-white">{ch.sent}</strong> touches ·{' '}
                          <strong className="text-emerald-400">{ch.positiveReplies}</strong> positive replies
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-neutral-800 bg-neutral-950 p-4">
                <h2 className="mb-3 text-sm font-semibold text-white">
                  Active Openings vs Cold Outreach
                </h2>
                <div className="space-y-2 text-xs">
                  {data?.byOpeningType.map((item) => {
                    const rate =
                      item.contacted > 0
                        ? Math.round((item.replied / item.contacted) * 100)
                        : 0;
                    return (
                      <div
                        key={item.label}
                        className="flex items-center justify-between rounded border border-neutral-800 bg-black px-3 py-2"
                      >
                        <span className="font-medium text-neutral-200">{item.label}</span>
                        <span className="text-neutral-400">
                          {item.total} total · {item.contacted} contacted ·{' '}
                          <strong className="text-emerald-400">{rate}% reply</strong>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Claude Resume Versions & Pitch Angles */}
            <section className="rounded-lg border border-neutral-800 bg-neutral-950 p-4">
              <h2 className="mb-3 text-sm font-semibold text-white">
                Tailored Resume Versions (Claude)
              </h2>
              {!data || data.byResumeVersion.length === 0 ? (
                <p className="text-xs text-neutral-500">
                  Log a <code className="font-mono text-neutral-300">Tailored Resume Version</code> on companies/activities to compare reply rates.
                </p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-neutral-800 text-neutral-400">
                      <th className="py-2 pr-3">Version</th>
                      <th className="py-2 pr-3">Companies</th>
                      <th className="py-2 pr-3">Replied</th>
                      <th className="py-2">Interviews</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-800">
                    {data.byResumeVersion.map((r) => (
                      <tr key={r.label}>
                        <td className="py-2 pr-3 font-medium text-white">{r.label}</td>
                        <td className="py-2 pr-3 text-neutral-300">{r.companies}</td>
                        <td className="py-2 pr-3 text-emerald-400">{r.replied}</td>
                        <td className="py-2 text-sky-400">{r.interviews}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            <section className="rounded-lg border border-neutral-800 bg-neutral-950 p-4">
              <h2 className="mb-3 text-sm font-semibold text-white">
                Pitch Angles (Claude)
              </h2>
              {!data || data.byPitchAngle.length === 0 ? (
                <p className="text-xs text-neutral-500">
                  Log a <code className="font-mono text-neutral-300">Pitch Angle</code> on companies/activities to track which framing converts best.
                </p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-neutral-800 text-neutral-400">
                      <th className="py-2 pr-3">Angle</th>
                      <th className="py-2 pr-3">Companies</th>
                      <th className="py-2 pr-3">Replied</th>
                      <th className="py-2">Interviews</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-800">
                    {data.byPitchAngle.map((p) => (
                      <tr key={p.label}>
                        <td className="py-2 pr-3 font-medium text-white">{p.label}</td>
                        <td className="py-2 pr-3 text-neutral-300">{p.companies}</td>
                        <td className="py-2 pr-3 text-emerald-400">{p.replied}</td>
                        <td className="py-2 text-sky-400">{p.interviews}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}

