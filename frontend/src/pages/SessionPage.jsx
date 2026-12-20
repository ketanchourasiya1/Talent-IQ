import { useUser } from "@clerk/clerk-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import {
  useCodeReview,
  useEndSession,
  useJoinSession,
  useRequestCodeReview,
  useSessionById,
} from "../hooks/useSessions";
import { sessionApi } from "../api/sessions";
import { PROBLEMS } from "../data/problems";
import { executeCode } from "../lib/piston";
import Navbar from "../components/Navbar";
import { Panel, PanelGroup, PanelResizeHandle } from "react-resizable-panels";
import { getDifficultyBadgeClass } from "../lib/utils";
import { EyeOffIcon, Loader2Icon, LogOutIcon, PhoneOffIcon } from "lucide-react";
import CodeEditorPanel from "../components/CodeEditorPanel";
import OutputPanel from "../components/OutputPanel";
import AIReviewPanel from "../components/AIReviewPanel";

import useStreamClient from "../hooks/useStreamClient";
import { StreamCall, StreamVideo } from "@stream-io/video-react-sdk";
import VideoCallUI from "../components/VideoCallUI";

function SessionPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const { user } = useUser();
  const [output, setOutput] = useState(null);
  const [isRunning, setIsRunning] = useState(false);

  const { data: sessionData, isLoading: loadingSession, refetch } = useSessionById(id);

  const { mutate: joinSession } = useJoinSession();
  const endSessionMutation = useEndSession();
  const requestCodeReviewMutation = useRequestCodeReview();
  const joinAttempted = useRef(false);
  const proctorQueue = useRef([]);
  const proctorFlushTimer = useRef(null);
  const lastFocusLossAt = useRef(0);
  const [focusChangeCount, setFocusChangeCount] = useState(0);
  const [submissionId, setSubmissionId] = useState(null);

  const session = sessionData?.session;
  const isHost = session?.host?.clerkId === user?.id;
  const isParticipant = session?.participant?.clerkId === user?.id;

  const { call, channel, chatClient, isInitializingCall, streamClient } = useStreamClient(
    session,
    loadingSession,
    isHost,
    isParticipant
  );

  // find the problem data based on session problem title
  const problemData = session?.problem
    ? Object.values(PROBLEMS).find((p) => p.title === session.problem)
    : null;

  const [selectedLanguage, setSelectedLanguage] = useState("javascript");
  const [code, setCode] = useState(problemData?.starterCode?.[selectedLanguage] || "");
  const codeReviewQuery = useCodeReview(id, submissionId);

  // auto-join session if user is not already a participant and not the host
  useEffect(() => {
    joinAttempted.current = false;
  }, [id]);

  useEffect(() => {
    if (!session || !user || loadingSession) return;
    if (isHost || isParticipant) return;
    if (joinAttempted.current) return;

    joinAttempted.current = true;
    joinSession(id, { onSuccess: refetch });

  }, [session, user, loadingSession, isHost, isParticipant, id, joinSession, refetch]);

  // Collect lightweight client-side signals and send them in small batches.
  // These signals are evidence only; they do not automatically disqualify anyone.
  useEffect(() => {
    if (!id || session?.status !== "active" || (!isHost && !isParticipant)) return;

    const flushEvents = async () => {
      if (proctorQueue.current.length === 0) return;
      const events = proctorQueue.current.splice(0, proctorQueue.current.length);

      try {
        await sessionApi.recordProctorEvents(id, events);
      } catch (error) {
        console.warn("Unable to record focus events", error);
      }
    };

    const scheduleFlush = () => {
      if (proctorFlushTimer.current) return;
      proctorFlushTimer.current = window.setTimeout(() => {
        proctorFlushTimer.current = null;
        void flushEvents();
      }, 2000);
    };

    const recordEvent = (type) => {
      const now = Date.now();
      const isFocusLoss = type === "tab_hidden" || type === "window_blur";

      // Browsers commonly emit both hidden and blur for one tab switch.
      if (isFocusLoss && now - lastFocusLossAt.current < 750) return;
      if (isFocusLoss) {
        lastFocusLossAt.current = now;
        setFocusChangeCount((count) => count + 1);
      }

      proctorQueue.current.push({ type, occurredAt: new Date(now).toISOString() });
      if (proctorQueue.current.length >= 10) {
        void flushEvents();
      } else {
        scheduleFlush();
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") recordEvent("tab_hidden");
    };
    const handleWindowBlur = () => recordEvent("window_blur");
    const handleCopy = () => recordEvent("copy");
    const handlePaste = () => recordEvent("paste");

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleWindowBlur);
    document.addEventListener("copy", handleCopy);
    document.addEventListener("paste", handlePaste);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleWindowBlur);
      document.removeEventListener("copy", handleCopy);
      document.removeEventListener("paste", handlePaste);
      if (proctorFlushTimer.current) {
        window.clearTimeout(proctorFlushTimer.current);
        proctorFlushTimer.current = null;
      }
      void flushEvents();
    };
  }, [id, session?.status, isHost, isParticipant]);

  // redirect the "participant" when session ends
  useEffect(() => {
    if (!session || loadingSession) return;

    if (session.status === "completed") navigate("/dashboard");
  }, [session, loadingSession, navigate]);

  // update code when problem loads or changes
  useEffect(() => {
    if (problemData?.starterCode?.[selectedLanguage]) {
      setCode(problemData.starterCode[selectedLanguage]);
    }
  }, [problemData, selectedLanguage]);

  const handleLanguageChange = (e) => {
    const newLang = e.target.value;
    setSelectedLanguage(newLang);
    // use problem-specific starter code
    const starterCode = problemData?.starterCode?.[newLang] || "";
    setCode(starterCode);
    setOutput(null);
    setSubmissionId(null);
  };

  const handleRequestReview = () => {
    if (!output) return;

    requestCodeReviewMutation.mutate(
      {
        sessionId: id,
        language: selectedLanguage,
        code,
        testOutput: output.success ? output.output || "" : output.error || "",
      },
      {
        onSuccess: (data) => {
          setSubmissionId(data.submissionId);
        },
      }
    );
  };

  const handleRunCode = async () => {
    setIsRunning(true);
    setOutput(null);
    setSubmissionId(null);

    const result = await executeCode(selectedLanguage, code);
    setOutput(result);
    setIsRunning(false);
  };

  const handleEndSession = () => {
    if (confirm("Are you sure you want to end this session? All participants will be notified.")) {
      // this will navigate the HOST to dashboard
      endSessionMutation.mutate(id, { onSuccess: () => navigate("/dashboard") });
    }
  };

  return (
    <div className="h-screen bg-base-200 flex flex-col">
      <Navbar />

      <div className="flex-1 min-h-0 p-2 md:p-3">
        <PanelGroup direction="horizontal">
          {/* LEFT PANEL - CODE EDITOR & PROBLEM DETAILS */}
          <Panel defaultSize={50} minSize={30}>
            <PanelGroup direction="vertical">
              {/* PROBLEM DSC PANEL */}
              <Panel defaultSize={50} minSize={20}>
                <div className="h-full overflow-y-auto workspace-surface rounded-lg">
                  {/* HEADER SECTION */}
                  <div className="p-6 bg-base-100 border-b border-base-300">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h1 className="text-2xl font-semibold tracking-tight text-base-content">
                          {session?.problem || "Loading..."}
                        </h1>
                        {problemData?.category && (
                          <p className="text-base-content/60 mt-1">{problemData.category}</p>
                        )}
                        <p className="text-base-content/60 mt-2">
                          Host: {session?.host?.name || "Loading..."} •{" "}
                          {session?.participant ? 2 : 1}/2 participants
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        {session?.status === "active" && (
                          <div
                            className="flex items-center gap-1.5 text-xs text-base-content/60"
                            title="Focus changes are recorded for session review"
                          >
                            <EyeOffIcon className="w-4 h-4" />
                            <span>Focus changes: {focusChangeCount}</span>
                          </div>
                        )}
                        <span
                          className={`badge badge-lg ${getDifficultyBadgeClass(
                            session?.difficulty
                          )}`}
                        >
                          {session?.difficulty.slice(0, 1).toUpperCase() +
                            session?.difficulty.slice(1) || "Easy"}
                        </span>
                        {isHost && session?.status === "active" && (
                          <button
                            onClick={handleEndSession}
                            disabled={endSessionMutation.isPending}
                            className="btn btn-error btn-sm gap-2"
                          >
                            {endSessionMutation.isPending ? (
                              <Loader2Icon className="w-4 h-4 animate-spin" />
                            ) : (
                              <LogOutIcon className="w-4 h-4" />
                            )}
                            End Session
                          </button>
                        )}
                        {session?.status === "completed" && (
                          <span className="badge badge-ghost badge-lg">Completed</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="p-6 space-y-6">
                    {/* problem desc */}
                    {problemData?.description && (
                      <div className="surface-panel p-5">
                        <h2 className="text-base font-semibold mb-4 text-base-content">Description</h2>
                        <div className="space-y-3 text-base leading-relaxed">
                          <p className="text-base-content/90">{problemData.description.text}</p>
                          {problemData.description.notes?.map((note, idx) => (
                            <p key={idx} className="text-base-content/90">
                              {note}
                            </p>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* examples section */}
                    {problemData?.examples && problemData.examples.length > 0 && (
                      <div className="surface-panel p-5">
                        <h2 className="text-base font-semibold mb-4 text-base-content">Examples</h2>

                        <div className="space-y-4">
                          {problemData.examples.map((example, idx) => (
                            <div key={idx}>
                              <div className="flex items-center gap-2 mb-2">
                                <span className="badge badge-sm">{idx + 1}</span>
                                <p className="font-semibold text-base-content">Example {idx + 1}</p>
                              </div>
                              <div className="bg-base-200 rounded-lg p-4 font-mono text-sm space-y-1.5">
                                <div className="flex gap-2">
                                  <span className="text-primary font-bold min-w-[70px]">
                                    Input:
                                  </span>
                                  <span>{example.input}</span>
                                </div>
                                <div className="flex gap-2">
                                  <span className="text-secondary font-bold min-w-[70px]">
                                    Output:
                                  </span>
                                  <span>{example.output}</span>
                                </div>
                                {example.explanation && (
                                  <div className="pt-2 border-t border-base-300 mt-2">
                                    <span className="text-base-content/60 font-sans text-xs">
                                      <span className="font-semibold">Explanation:</span>{" "}
                                      {example.explanation}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Constraints */}
                    {problemData?.constraints && problemData.constraints.length > 0 && (
                      <div className="surface-panel p-5">
                        <h2 className="text-base font-semibold mb-4 text-base-content">Constraints</h2>
                        <ul className="space-y-2 text-base-content/90">
                          {problemData.constraints.map((constraint, idx) => (
                            <li key={idx} className="flex gap-2">
                              <span className="text-primary">•</span>
                              <code className="text-sm">{constraint}</code>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              </Panel>

              <PanelResizeHandle className="h-2 workspace-handle cursor-row-resize" />

              <Panel defaultSize={50} minSize={20}>
                <PanelGroup direction="vertical">
                  <Panel defaultSize={55} minSize={30}>
                    <CodeEditorPanel
                      selectedLanguage={selectedLanguage}
                      code={code}
                      isRunning={isRunning}
                      onLanguageChange={handleLanguageChange}
                      onCodeChange={(value) => {
                        setCode(value);
                        setSubmissionId(null);
                      }}
                      onRunCode={handleRunCode}
                      onRequestReview={handleRequestReview}
                      canRequestReview={Boolean(output) && !requestCodeReviewMutation.isPending}
                      isReviewing={requestCodeReviewMutation.isPending}
                    />
                  </Panel>

                  <PanelResizeHandle className="h-2 workspace-handle cursor-row-resize" />

                  <Panel defaultSize={20} minSize={10}>
                    <OutputPanel output={output} />
                  </Panel>

                  <PanelResizeHandle className="h-2 workspace-handle cursor-row-resize" />

                  <Panel defaultSize={25} minSize={15}>
                    <AIReviewPanel
                      data={codeReviewQuery.data}
                      isLoading={codeReviewQuery.isLoading}
                      hasRunCode={Boolean(output)}
                    />
                  </Panel>
                </PanelGroup>
              </Panel>
            </PanelGroup>
          </Panel>

          <PanelResizeHandle className="w-2 workspace-handle cursor-col-resize" />

          {/* RIGHT PANEL - VIDEO CALLS & CHAT */}
          <Panel defaultSize={50} minSize={30}>
            <div className="h-full workspace-surface rounded-lg p-3 overflow-auto">
              {isInitializingCall ? (
                <div className="h-full flex items-center justify-center">
                  <div className="text-center">
                    <Loader2Icon className="w-12 h-12 mx-auto animate-spin text-primary mb-4" />
                    <p className="text-lg">Connecting to video call...</p>
                  </div>
                </div>
              ) : !streamClient || !call ? (
                <div className="h-full flex items-center justify-center">
                  <div className="card bg-base-100 shadow-xl max-w-md">
                    <div className="card-body items-center text-center">
                      <div className="w-24 h-24 bg-error/10 rounded-full flex items-center justify-center mb-4">
                        <PhoneOffIcon className="w-12 h-12 text-error" />
                      </div>
                      <h2 className="card-title text-2xl">Connection Failed</h2>
                      <p className="text-base-content/70">Unable to connect to the video call</p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="h-full">
                  <StreamVideo client={streamClient}>
                    <StreamCall call={call}>
                      <VideoCallUI chatClient={chatClient} channel={channel} />
                    </StreamCall>
                  </StreamVideo>
                </div>
              )}
            </div>
          </Panel>
        </PanelGroup>
      </div>
    </div>
  );
}

export default SessionPage;
