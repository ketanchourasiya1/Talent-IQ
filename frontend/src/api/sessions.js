import axiosInstance from "../lib/axios";

export const sessionApi = {
  createSession: async (data) => {
    const response = await axiosInstance.post("/sessions", data);
    return response.data;
  },

  getActiveSessions: async () => {
    const response = await axiosInstance.get("/sessions/active");
    return response.data;
  },
  getMyRecentSessions: async () => {
    const response = await axiosInstance.get("/sessions/my-recent");
    return response.data;
  },

  getSessionById: async (id) => {
    const response = await axiosInstance.get(`/sessions/${id}`);
    return response.data;
  },

  joinSession: async (id) => {
    const response = await axiosInstance.post(`/sessions/${id}/join`);
    return response.data;
  },
  endSession: async (id) => {
    const response = await axiosInstance.post(`/sessions/${id}/end`);
    return response.data;
  },
  recordProctorEvents: async (id, events) => {
    const response = await axiosInstance.post(`/sessions/${id}/proctor-events`, { events });
    return response.data;
  },
  requestCodeReview: async ({ sessionId, language, code, testOutput }) => {
    const response = await axiosInstance.post(`/sessions/${sessionId}/review`, {
      language,
      code,
      testOutput,
    });
    return response.data;
  },
  getCodeReviewStatus: async ({ sessionId, submissionId }) => {
    const response = await axiosInstance.get(`/sessions/${sessionId}/review/${submissionId}`);
    return response.data;
  },
  getStreamToken: async () => {
    const response = await axiosInstance.get(`/chat/token`);
    return response.data;
  },
};
