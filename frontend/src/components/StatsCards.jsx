import { TrophyIcon, UsersIcon } from "lucide-react";

function StatsCards({ activeSessionsCount, recentSessionsCount }) {
  return (
    <div className="lg:col-span-1 grid grid-cols-2 gap-4 lg:grid-cols-1">
      {/* Active Count */}
      <div className="surface-panel surface-panel-hover">
        <div className="card-body p-5">
          <div className="flex items-center justify-between mb-5">
            <div className="p-2.5 bg-primary/10 rounded-lg">
              <UsersIcon className="w-5 h-5 text-primary" />
            </div>
            <div className="badge badge-primary badge-sm">Live</div>
          </div>
          <div className="text-3xl font-semibold tracking-tight mb-1">{activeSessionsCount}</div>
          <div className="text-xs font-medium uppercase tracking-wide opacity-60">Active sessions</div>
        </div>
      </div>

      {/* Recent Count */}
      <div className="surface-panel surface-panel-hover">
        <div className="card-body p-5">
          <div className="flex items-center justify-between mb-5">
            <div className="p-2.5 bg-secondary/10 rounded-lg">
              <TrophyIcon className="w-5 h-5 text-secondary" />
            </div>
          </div>
          <div className="text-3xl font-semibold tracking-tight mb-1">{recentSessionsCount}</div>
          <div className="text-xs font-medium uppercase tracking-wide opacity-60">Total sessions</div>
        </div>
      </div>
    </div>
  );
}

export default StatsCards;
