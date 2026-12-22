import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  Avatar,
  Box,
  Button,
  Card,
  Chip,
  Container,
  IconButton,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
  useTheme,
} from "@mui/material";
import AssistantIcon from "@mui/icons-material/Assistant";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import PersonIcon from "@mui/icons-material/Person";
import RefreshIcon from "@mui/icons-material/Refresh";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import SendIcon from "@mui/icons-material/Send";
import ThumbDownIcon from "@mui/icons-material/ThumbDown";
import ThumbDownOffAltIcon from "@mui/icons-material/ThumbDownOffAlt";
import ThumbUpIcon from "@mui/icons-material/ThumbUp";
import ThumbUpOffAltIcon from "@mui/icons-material/ThumbUpOffAlt";
import { alpha } from "@mui/material/styles";
import { useSnackbar } from "notistack";
import api from "../../utils/axios";
import { AuthContext } from "../../context/AuthContext";
import logger from "../../utils/logger.js";

const INITIAL_MESSAGES = [
  {
    id: "welcome",
    body: "Hey, I'm your MSW Assistant! Ask me to calculate your attendance eligibility & classes needed, subject marks needed to pass/score higher, draft a leave letter, check notices, scholarships, library books, fees, MSW studies/viva/career, or any general question.",
    sender: "ai",
  },
];

const quickOptions = [
  "Attendance Eligibility",
  "Subject Marks Needed",
  "Latest Notices",
  "Scholarships",
  "Library Books",
  "Fees & Fines",
  "Leave Letter",
  "Career After MSW",
  "MSW Viva Tips",
  "MSW Methods",
  "College Location",
];

const quickOptionPrompts = {
  "Attendance Eligibility": "Calculate my attendance eligibility and how many classes I need to attend",
  "Subject Marks Needed": "Calculate my subject marks and how much I need to score",
  "Latest Notices": "Show me the latest notices and circulars",
  "Scholarships": "What scholarships are currently open?",
  "Library Books": "Which library books are available?",
  "Fees & Fines": "How do I check and pay my fees or library fines?",
  "Leave Letter": "Write a leave letter to HOD",
  "Career After MSW": "What are career options after MSW?",
  "MSW Viva Tips": "Tips for viva preparation",
  "MSW Methods": "What are the methods of social work?",
  "College Location": "Where is SEVA MSW College located and what are the contact details?",
};

const CampusBuddyHeader = () => {
  const theme = useTheme();
  const isLight = theme.palette.mode === "light";
  const colorMode = isLight ? "primary" : "info";

  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1.5,
        px: { xs: 2, sm: 3 },
        pt: { xs: 1.5, sm: 2 },
        pb: 1.5,
      }}
    >
      <Avatar
        sx={{
          bgcolor: theme.palette[colorMode].main,
          width: { xs: 40, sm: 48 },
          height: { xs: 40, sm: 48 },
        }}
      >
        <AssistantIcon />
      </Avatar>
      <Box>
        <Typography variant="h6" sx={{ fontWeight: 800, lineHeight: 1.1 }}>
          MSW Assistant
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Your Personal Campus Assistant
        </Typography>
      </Box>
    </Box>
  );
};

const CampusBuddy = () => {
  const theme = useTheme();
  const { enqueueSnackbar } = useSnackbar();
  const { user } = useContext(AuthContext);
  const isLight = theme.palette.mode === "light";
  const accentColor = isLight ? theme.palette.primary.main : theme.palette.info.main;
  const storageKey = `msw_assistant_chat_${user?._id || "guest"}`;

  const [messages, setMessages] = useState(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return INITIAL_MESSAGES;
  });
  const [messageInput, setMessageInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [activeProvider, setActiveProvider] = useState("built-in");
  const messagesEndRef = useRef(null);

  useEffect(() => {
    api
      .get("campus-buddy/status", { skipGlobalLoader: true })
      .then((res) => {
        const provider = res?.data?.data?.activeProvider;
        if (provider) setActiveProvider(provider);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(messages.slice(-40)));
    } catch {
      // Ignore storage quota errors
    }
  }, [messages, storageKey]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const surfaceStyles = useMemo(
    () => ({
      card: {
        backgroundColor: theme.palette.background.paper,
        border: `1px solid ${theme.palette.divider}`,
        boxShadow: isLight ? "0 12px 30px rgba(15, 23, 42, 0.06)" : "0 12px 30px rgba(0, 0, 0, 0.25)",
      },
      chatArea: {
        backgroundColor: isLight ? theme.palette.background.default : theme.palette.background.paper,
      },
      userBubble: {
        backgroundColor: accentColor,
        color: theme.palette.common.white,
      },
      botBubble: {
        backgroundColor: isLight ? theme.palette.grey[100] : theme.palette.grey[800],
        color: theme.palette.text.primary,
        border: `1px solid ${theme.palette.divider}`,
      },
      input: {
        backgroundColor: theme.palette.background.paper,
      },
    }),
    [accentColor, isLight, theme.palette.background.default, theme.palette.background.paper, theme.palette.common.white, theme.palette.divider, theme.palette.grey, theme.palette.text.primary]
  );

  const sendMessage = async (text = messageInput) => {
    const query = text.trim();
    if (!query || isLoading) {
      return;
    }

    const userMessage = {
      id: `${Date.now()}-user`,
      body: query,
      sender: "user",
    };

    setMessages((prev) => [...prev, userMessage]);
    setMessageInput("");
    setIsLoading(true);

    try {
      const response = await api.post("campus-buddy/query", { query });
      const payload = response?.data?.data || {};
      const output =
        payload.output ||
        response?.data?.answer ||
        "I couldn't fetch a response right now.";
      if (payload.provider) setActiveProvider(payload.provider);
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-ai`,
          body: output,
          sender: "ai",
          query,
          source: payload.source || "assistant",
          followUps: Array.isArray(payload.followUps) ? payload.followUps : [],
          rating: null,
        },
      ]);
    } catch (error) {
      logger.error("Error communicating with MSW Assistant:", error);
      enqueueSnackbar("Error communicating with MSW Assistant. Please try again.", {
        variant: "error",
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-ai-error`,
          body: "I couldn't reach the MSW Assistant service right now (the server may be waking up). Please try again in a few seconds.",
          sender: "ai",
          isError: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegenerate = async (targetMsg) => {
    if (!targetMsg?.query || isLoading) return;
    setIsLoading(true);
    try {
      const response = await api.post("campus-buddy/query", {
        query: targetMsg.query,
        regenerate: true,
      });
      const payload = response?.data?.data || {};
      const output = payload.output || response?.data?.answer;
      if (output) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === targetMsg.id
              ? {
                  ...m,
                  body: output,
                  source: payload.source || m.source,
                  followUps: Array.isArray(payload.followUps) ? payload.followUps : m.followUps,
                  rating: null,
                }
              : m
          )
        );
      }
    } catch {
      enqueueSnackbar("Could not regenerate response right now.", { variant: "error" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleRateMessage = async (targetMsg, rating) => {
    if (!targetMsg?.query || targetMsg.rating === rating) return;
    setMessages((prev) =>
      prev.map((m) => (m.id === targetMsg.id ? { ...m, rating } : m))
    );
    try {
      await api.post(
        "campus-buddy/feedback",
        {
          query: targetMsg.query,
          response: targetMsg.body,
          rating,
          source: targetMsg.source || "assistant",
        },
        { skipGlobalLoader: true }
      );
      enqueueSnackbar(
        rating === "up"
          ? "Thanks! Marked helpful."
          : "Feedback saved to improve future answers.",
        { variant: rating === "up" ? "success" : "info" }
      );
    } catch {
      enqueueSnackbar("Feedback recorded locally.", { variant: "info" });
    }
  };

  const handleClearChat = async () => {
    setMessages(INITIAL_MESSAGES);
    setMessageInput("");
    try {
      sessionStorage.removeItem(storageKey);
      await api.post("campus-buddy/clear");
    } catch {
      // Local reset succeeds even if backend reset fails
    }
  };

  const handleCopyMessage = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      enqueueSnackbar("Copied response", { variant: "success" });
    } catch {
      enqueueSnackbar("Could not copy response", { variant: "warning" });
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  };

  const handleQuickOption = (option) => {
    const prompt = quickOptionPrompts[option] || option;
    sendMessage(prompt);
  };

  return (
    <Box sx={{ flexGrow: 1, minHeight: "100vh" }}>
      <CampusBuddyHeader />

      <Container maxWidth="lg" sx={{ pb: 2 }}>
        <Paper
          elevation={0}
          sx={{
            mb: 1.5,
            px: { xs: 1.5, sm: 2 },
            py: { xs: 1.2, sm: 1.5 },
            borderRadius: 2,
            border: `1px solid ${alpha(accentColor, 0.35)}`,
            background: isLight
              ? `linear-gradient(120deg, ${alpha(accentColor, 0.08)} 0%, ${alpha(theme.palette.success.main, 0.08)} 100%)`
              : `linear-gradient(120deg, ${alpha(accentColor, 0.16)} 0%, ${alpha(theme.palette.success.main, 0.12)} 100%)`,
          }}
        >
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1.2}
            alignItems={{ xs: "flex-start", sm: "center" }}
            justifyContent="space-between"
          >
            <Box>
              <Typography
                variant="subtitle1"
                sx={{
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  gap: 0.7,
                }}
              >
                <AssistantIcon sx={{ fontSize: 18, color: accentColor }} />
                MSW Assistant — SEVA Master of Social Work College, Raichur
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Calculate attendance eligibility & classes needed, subject passing/target scores, live notices, scholarships, library books, fees, MSW studies, or general topics.
              </Typography>
            </Box>
            <Stack direction="row" spacing={0.8} alignItems="center" flexWrap="wrap" useFlexGap>
              <Chip
                size="small"
                label={
                  activeProvider === "built-in"
                    ? "Engine: Portal + Web Q&A"
                    : `Engine: ${activeProvider.toUpperCase()} + Portal`
                }
                sx={{ borderColor: alpha(accentColor, 0.4) }}
                variant="outlined"
              />
              <Chip
                size="small"
                label="MSW & General Q&A"
                color={isLight ? "primary" : "info"}
                variant="filled"
              />
              <Tooltip title="Reset chat">
                <span>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={handleClearChat}
                    disabled={isLoading || messages.length <= 1}
                    startIcon={<RestartAltIcon fontSize="small" />}
                    sx={{ textTransform: "none", borderRadius: 999 }}
                  >
                    Clear
                  </Button>
                </span>
              </Tooltip>
            </Stack>
          </Stack>
        </Paper>

        <Card
          sx={{
            ...surfaceStyles.card,
            borderRadius: 3,
            overflow: "hidden",
          }}
        >
          <Box
            sx={{
              ...surfaceStyles.chatArea,
              display: "flex",
              flexDirection: "column",
              height: { xs: "calc(100vh - 260px)", md: "68vh" },
              minHeight: 420,
            }}
          >
            <Box
              sx={{
                flexGrow: 1,
                px: { xs: 2, sm: 3 },
                py: { xs: 2, sm: 3 },
                overflowY: "auto",
              }}
            >
              <Stack spacing={1.6}>
                {messages.map((message, index) => {
                  const isUser = message.sender === "user";
                  const showActions = !isUser && message.id !== "welcome" && !message.isError;
                  const isLatestAi = !isUser && index === messages.length - 1;

                  return (
                    <Box key={message.id}>
                      <Box
                        sx={{
                          display: "flex",
                          justifyContent: isUser ? "flex-end" : "flex-start",
                          gap: 1,
                        }}
                      >
                        {!isUser && (
                          <Avatar sx={{ bgcolor: accentColor, width: 34, height: 34 }}>
                            <AssistantIcon sx={{ fontSize: 18 }} />
                          </Avatar>
                        )}
                        <Paper
                          elevation={0}
                          sx={{
                            ...(isUser ? surfaceStyles.userBubble : surfaceStyles.botBubble),
                            px: 2,
                            py: 1.5,
                            borderRadius: 3,
                            maxWidth: { xs: "85%", sm: "70%" },
                            whiteSpace: "pre-wrap",
                            wordBreak: "break-word",
                          }}
                        >
                          <Typography variant="body2" sx={{ lineHeight: 1.6 }}>
                            {message.body}
                          </Typography>
                          {showActions && (
                            <Stack
                              direction="row"
                              spacing={0.5}
                              alignItems="center"
                              justifyContent="flex-end"
                              sx={{ mt: 1, pt: 0.75, borderTop: `1px solid ${alpha(theme.palette.divider, 0.6)}` }}
                            >
                              <Tooltip title="Helpful">
                                <IconButton
                                  size="small"
                                  aria-label="Helpful"
                                  color={message.rating === "up" ? "success" : "default"}
                                  onClick={() => handleRateMessage(message, "up")}
                                >
                                  {message.rating === "up" ? (
                                    <ThumbUpIcon sx={{ fontSize: 15 }} />
                                  ) : (
                                    <ThumbUpOffAltIcon sx={{ fontSize: 15 }} />
                                  )}
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="Not helpful">
                                <IconButton
                                  size="small"
                                  aria-label="Not helpful"
                                  color={message.rating === "down" ? "warning" : "default"}
                                  onClick={() => handleRateMessage(message, "down")}
                                >
                                  {message.rating === "down" ? (
                                    <ThumbDownIcon sx={{ fontSize: 15 }} />
                                  ) : (
                                    <ThumbDownOffAltIcon sx={{ fontSize: 15 }} />
                                  )}
                                </IconButton>
                              </Tooltip>
                              {message.query && (
                                <Tooltip title="Regenerate">
                                  <IconButton
                                    size="small"
                                    aria-label="Regenerate response"
                                    disabled={isLoading}
                                    onClick={() => handleRegenerate(message)}
                                  >
                                    <RefreshIcon sx={{ fontSize: 15 }} />
                                  </IconButton>
                                </Tooltip>
                              )}
                              <Tooltip title="Copy response">
                                <IconButton
                                  size="small"
                                  aria-label="Copy response"
                                  onClick={() => handleCopyMessage(message.body)}
                                >
                                  <ContentCopyIcon sx={{ fontSize: 15 }} />
                                </IconButton>
                              </Tooltip>
                            </Stack>
                          )}
                        </Paper>
                        {isUser && (
                          <Avatar sx={{ bgcolor: accentColor, width: 34, height: 34 }}>
                            <PersonIcon sx={{ fontSize: 18 }} />
                          </Avatar>
                        )}
                      </Box>
                      {isLatestAi && Array.isArray(message.followUps) && message.followUps.length > 0 && !isLoading && (
                        <Stack direction="row" spacing={0.8} useFlexGap flexWrap="wrap" sx={{ pl: 5.5, mt: 0.8 }}>
                          {message.followUps.map((followUp) => (
                            <Chip
                              key={followUp}
                              size="small"
                              label={followUp}
                              variant="outlined"
                              clickable
                              onClick={() => sendMessage(followUp)}
                              sx={{ borderColor: alpha(accentColor, 0.35), fontSize: "0.75rem" }}
                            />
                          ))}
                        </Stack>
                      )}
                    </Box>
                  );
                })}

                {isLoading && (
                  <Box sx={{ display: "flex", justifyContent: "flex-start", gap: 1 }}>
                    <Avatar sx={{ bgcolor: accentColor, width: 34, height: 34 }}>
                      <AssistantIcon sx={{ fontSize: 18 }} />
                    </Avatar>
                    <Paper
                      elevation={0}
                      sx={{
                        ...surfaceStyles.botBubble,
                        px: 2,
                        py: 1.5,
                        borderRadius: 3,
                      }}
                    >
                      <Typography variant="body2">Thinking...</Typography>
                    </Paper>
                  </Box>
                )}
                <Box ref={messagesEndRef} />
              </Stack>
            </Box>

            <Box
              sx={{
                px: { xs: 1.5, sm: 2 },
                py: 2,
                borderTop: `1px solid ${theme.palette.divider}`,
                ...surfaceStyles.input,
              }}
            >
              <Stack spacing={1.2}>
                <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                  {quickOptions.map((option) => (
                    <Button
                      key={option}
                      variant="outlined"
                      size="small"
                      disabled={isLoading}
                      onClick={() => handleQuickOption(option)}
                      sx={{
                        borderRadius: 999,
                        textTransform: "none",
                        borderColor: alpha(accentColor, 0.35),
                        color: isLight ? theme.palette.text.primary : theme.palette.info.light,
                        bgcolor: isLight ? theme.palette.common.white : "rgba(20, 34, 58, 0.28)",
                        '&:hover': {
                          borderColor: accentColor,
                          bgcolor: alpha(accentColor, isLight ? 0.08 : 0.18),
                        },
                      }}
                    >
                      {option}
                    </Button>
                  ))}
                </Stack>

                <Stack direction="row" spacing={1} alignItems="flex-end">
                  <TextField
                    fullWidth
                    value={messageInput}
                    onChange={(event) => setMessageInput(event.target.value)}
                    onKeyDown={handleKeyDown}
                    variant="outlined"
                    size="small"
                    multiline
                    minRows={1}
                    maxRows={4}
                    placeholder={isLoading ? "Thinking..." : "Type your message..."}
                    sx={{
                      '& .MuiOutlinedInput-root': {
                        borderRadius: 2,
                        backgroundColor: theme.palette.background.paper,
                      },
                    }}
                  />
                  <Button
                    variant="contained"
                    onClick={() => sendMessage()}
                    disabled={!messageInput.trim() || isLoading}
                    sx={{
                      minWidth: 48,
                      height: 40,
                      borderRadius: 2,
                    }}
                  >
                    <SendIcon fontSize="small" />
                  </Button>
                </Stack>
              </Stack>
            </Box>
          </Box>
        </Card>
      </Container>
    </Box>
  );
};

export default CampusBuddy;
