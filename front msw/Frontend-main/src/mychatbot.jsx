import React from "react";
import ChatBot from "react-chatbotify";
import { askRag } from "./apiCalls.js";
import { Box, Chip, Paper, Stack, Typography } from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import AssistantIcon from "@mui/icons-material/Assistant";

const PORTAL_OPTIONS = [
  "Latest Notices",
  "Scholarships",
  "Library Books",
  "Fees & Fines",
  "Attendance",
  "Grievance",
  "SEVA MSW College Location",
];

const EXAM_OPTIONS = [
  "Internal Assessment (IA)",
  "External (Raichur University)",
  "Scorecard & Results",
];

const CURRICULUM_OPTIONS = [
  "What is MSW?",
  "Methods of Social Work",
  "Social Casework",
  "Social Group Work",
  "Community Organization",
  "Fieldwork & Rural Camp",
];

const getRagResponse = async (prompt) => {
  try {
    return await askRag(prompt);
  } catch (_error) {
    return "I could not fetch that right now. Please try again in a moment.";
  }
};

const MyChatBot = () => {
  const theme = useTheme();
  const isLight = theme.palette.mode === "light";
  const accentColor = isLight ? theme.palette.primary.main : theme.palette.info.main;

  const chatbotStyles = {
    chatWindowStyle: {
      position: "relative",
      width: "100%",
      height: "min(78vh, 760px)",
      maxHeight: "calc(100vh - 120px)",
      borderRadius: 12,
      backgroundColor: theme.palette.background.paper,
      boxShadow: isLight
        ? "0 10px 30px rgba(15, 23, 42, 0.08)"
        : "0 10px 30px rgba(0, 0, 0, 0.25)",
      border: `1px solid ${theme.palette.divider}`,
    },
    bodyStyle: {
      backgroundColor: isLight ? theme.palette.background.default : theme.palette.background.paper,
      color: theme.palette.text.primary,
    },
    chatInputContainerStyle: {
      backgroundColor: theme.palette.background.paper,
      borderTop: `1px solid ${theme.palette.divider}`,
    },
    chatInputAreaStyle: {
      backgroundColor: theme.palette.background.paper,
      color: theme.palette.text.primary,
    },
    chatInputAreaFocusedStyle: {
      boxShadow: `0 0 0 2px ${alpha(accentColor, 0.16)}`,
      borderColor: accentColor,
    },
    userBubbleStyle: {
      backgroundColor: accentColor,
      color: theme.palette.common.white,
      boxShadow: `0 2px 8px ${alpha(accentColor, 0.2)}`,
    },
    botBubbleStyle: {
      backgroundColor: isLight ? theme.palette.grey[100] : theme.palette.grey[800],
      color: theme.palette.text.primary,
      border: `1px solid ${theme.palette.divider}`,
      boxShadow: isLight ? "0 1px 3px rgba(15, 23, 42, 0.05)" : "none",
    },
    botOptionStyle: {
      backgroundColor: isLight ? theme.palette.common.white : "rgba(20, 34, 58, 0.45)",
      color: isLight ? theme.palette.text.primary : "#d7ebff",
      borderColor: alpha(accentColor, isLight ? 0.28 : 0.6),
    },
    botOptionHoveredStyle: {
      backgroundColor: alpha(accentColor, isLight ? 0.1 : 0.24),
      color: theme.palette.text.primary,
      borderColor: alpha(accentColor, 0.95),
    },
    chatMessagePromptStyle: {
      backgroundColor: theme.palette.background.paper,
      color: theme.palette.text.secondary,
      border: `0.5px solid ${theme.palette.divider}`,
    },
    chatMessagePromptHoveredStyle: {
      backgroundColor: alpha(accentColor, isLight ? 0.08 : 0.18),
      color: theme.palette.text.primary,
      borderColor: accentColor,
    },
  };

  const themes = [{ id: "omen", version: "0.1.0" }];

  const helpOptions = [
    "Campus & Portal Info",
    "MSW Curriculum",
    "Exam Updates",
    "Ask Any Question",
  ];

  const flow = {
    ask_portal_info: {
      message: "Select a campus topic (or type your question below):",
      options: PORTAL_OPTIONS,
      path: "answer_user_input",
    },
    ask_exam_updates: {
      message: "Select an examination topic (or type your question):",
      options: EXAM_OPTIONS,
      path: "answer_user_input",
    },
    ask_msw_curriculum: {
      message: "Select an MSW topic (or type your question):",
      options: CURRICULUM_OPTIONS,
      path: "answer_user_input",
    },
    answer_user_input: {
      message: async (params) => getRagResponse(params.userInput),
      path: "repeat",
    },
    start: {
      message:
        "Hi! Welcome to MSW Assistant for SEVA Master of Social Work College, Raichur. Ask me anything or pick a topic below!",
      transition: { duration: 400 },
      path: "show_options",
    },
    show_options: {
      message: "Choose a category or type any question directly:",
      options: helpOptions,
      path: async (params) => {
        switch (params.userInput) {
          case "Campus & Portal Info":
            return "ask_portal_info";
          case "MSW Curriculum":
            return "ask_msw_curriculum";
          case "Exam Updates":
            return "ask_exam_updates";
          case "Ask Any Question":
            return "ask_free_question";
          default:
            return "answer_user_input";
        }
      },
    },
    prompt_again: {
      message: "Ask another question or pick a category:",
      options: helpOptions,
      path: async (params) => {
        switch (params.userInput) {
          case "Campus & Portal Info":
            return "ask_portal_info";
          case "MSW Curriculum":
            return "ask_msw_curriculum";
          case "Exam Updates":
            return "ask_exam_updates";
          case "Ask Any Question":
            return "ask_free_question";
          default:
            return "answer_user_input";
        }
      },
    },
    ask_free_question: {
      message: "Type your question below — I'll do my best to answer!",
      path: "answer_user_input",
    },
    repeat: {
      transition: { duration: 800 },
      path: "prompt_again",
    },
  };

  return (
    <Box sx={{ px: { xs: 1, sm: 2 }, pt: { xs: 1, sm: 2 } }}>
      <Paper
        elevation={0}
        sx={{
          mb: 1.5,
          px: { xs: 1.5, sm: 2 },
          py: { xs: 1.2, sm: 1.5 },
          borderRadius: 2,
          border: `1px solid ${alpha(accentColor, 0.35)}`,
          background: isLight
            ? `linear-gradient(120deg, ${alpha(accentColor, 0.09)} 0%, ${alpha(theme.palette.success.main, 0.08)} 100%)`
            : `linear-gradient(120deg, ${alpha(accentColor, 0.16)} 0%, ${alpha(theme.palette.success.main, 0.13)} 100%)`,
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
                Ask any question about live notices, scholarships, library books, attendance, fees, MSW studies, math, or general topics.
              </Typography>
            </Box>
            <Stack direction="row" spacing={0.8} flexWrap="wrap" useFlexGap>
              <Chip
                size="small"
                label="Live Portal Data"
                sx={{ borderColor: alpha(accentColor, 0.4) }}
                variant="outlined"
              />
              <Chip
                size="small"
                label="MSW & General Q&A"
                color={isLight ? "primary" : "info"}
                variant="filled"
              />
            </Stack>
          </Stack>
        </Paper>

        <ChatBot
        themes={themes}
        styles={chatbotStyles}
        settings={{
          general: { embedded: true, showHeader: false },
          chatHistory: { storageKey: "gemini_college_assistant" },
        }}
        flow={flow}
      />
    </Box>
  );
};

export default MyChatBot;
