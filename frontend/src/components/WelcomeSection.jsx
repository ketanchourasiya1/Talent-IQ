import { useUser } from "@clerk/clerk-react";
import { ArrowRightIcon, SparklesIcon, ZapIcon } from "lucide-react";

function WelcomeSection({ onCreateSession }) {
  const { user } = useUser();

  return (
    <div className="border-b border-base-300 bg-base-100">
      <div className="max-w-7xl mx-auto px-6 py-10">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
                <SparklesIcon className="w-5 h-5 text-primary" />
              </div>
              <h1 className="text-3xl font-semibold tracking-tight text-base-content">
                Welcome back, {user?.firstName || "there"}!
              </h1>
            </div>
            <p className="text-sm text-base-content/60 md:ml-12">Ready for your next interview session?</p>
          </div>
          <button
            onClick={onCreateSession}
            className="btn btn-primary btn-sm h-11 px-5 shadow-sm"
          >
            <div className="flex items-center gap-2 font-semibold">
              <ZapIcon className="w-4 h-4" />
              <span>Create Session</span>
              <ArrowRightIcon className="w-4 h-4" />
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}

export default WelcomeSection;
