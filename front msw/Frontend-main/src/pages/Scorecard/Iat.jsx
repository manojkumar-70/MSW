import { useState, useEffect, useContext, useCallback } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  FormControl,
  InputLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import AssistantIcon from "@mui/icons-material/Assistant";
import { AuthContext } from "../../context/AuthContext";
import { Link, useSearchParams } from "react-router-dom";
import useStudentSemester from "../../hooks/useStudentSemester";
import api from "../../utils/axios";
import { summarizeIatSubjects } from "../../utils/scoreCalculator";
import logger from "../../utils/logger.js";

const Iat = () => {
  const { user } = useContext(AuthContext);
  const theme = useTheme();
  const isSmDown = useMediaQuery(theme.breakpoints.down("sm"));
  const [searchParams] = useSearchParams();
  const menteeId = searchParams.get('menteeId');
  const { semester: studentSemester, loading: semesterLoading } = useStudentSemester();
  
  const [iatData, setIatData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedSemester, setSelectedSemester] = useState(null);

  const fetchIatData = useCallback(async () => {
    // Wait for semester to load before fetching
    if (semesterLoading) {
      return;
    }

    try {
      // Use menteeId from URL params if available, otherwise use logged-in user ID
      const userId = menteeId || user?._id;
      
      if (!userId) {
        setError("User not authenticated or mentee ID not provided.");
        setLoading(false);
        return;
      }
      
      logger.info(`Fetching IAT marks for user ID: ${userId} (${menteeId ? 'menteeId from URL' : 'logged-in user'})`);
      
      //  Adapt the endpoint to your IAT data endpoint
      const response = await api.get(`/students/iat/${userId}`);
      const data = response.data.data.iat; // Adjust based on your API response structure

      if (data && data.semesters) {
        setIatData(data.semesters);
        if (data.semesters.length > 0) {
          // Use student's current semester from profile if available and exists in data
          const defaultSem = studentSemester && data.semesters.find(s => s.semester === studentSemester)
            ? studentSemester
            : data.semesters[0].semester;
          logger.info('[Iat] Setting semester to:', defaultSem, '(studentSemester:', studentSemester, ', first available:', data.semesters[0].semester, ')');
          setSelectedSemester(defaultSem);
        }
      } else {
          setIatData([]);
      }

      setLoading(false);
    } catch (err) {
      setError("Failed to fetch Internal data");
      setLoading(false);
      logger.error(err); // Log the error for debugging
    }
  }, [semesterLoading, menteeId, user?._id, studentSemester]);

  useEffect(() => {
    fetchIatData();
  }, [fetchIatData]);

  const handleSemesterChange = (event) => {
    setSelectedSemester(parseInt(event.target.value, 10));
  };

  const getSubjectsForSemester = () => {
    if (!selectedSemester) return [];
    const semesterData = iatData.find((s) => s.semester === selectedSemester);
    if (!semesterData) return [];

    const subjectsMap = new Map();
    semesterData.subjects.forEach((subject) => {
      subjectsMap.set(subject.subjectCode, subject);
    });
    return Array.from(subjectsMap.values());
  };

  //  Get IAT marks for a specific subject and IAT number
    const getIatMarks = (subjectCode, iatNumber) => {
        if (!selectedSemester) return "";
        const semesterData = iatData.find(s => s.semester === selectedSemester);
        if (!semesterData) return "";

        const subject = semesterData.subjects.find(s => s.subjectCode === subjectCode);
        if (!subject) return "";

        switch (iatNumber) {
            case 1: return subject.iat1 || "";
            case 2: return subject.iat2 || "";
            case 3: return subject.avg || "";
            default: return "";
        }
    };



  return (
    <Container maxWidth="lg" sx={{ px: { xs: 1.5, sm: 3 }, py: { xs: 2, sm: 3 } }}>
      <Typography variant={isSmDown ? "h5" : "h4"} component="h1" gutterBottom align="center">
        Internal Marks Report
      </Typography>

      <Stack direction={{ xs: "column", sm: "row" }} sx={{ mb: 2, justifyContent: "center" }}>
        <FormControl size="small" sx={{ minWidth: { xs: "100%", sm: 220 } }}>
          <InputLabel id="iat-semester-select-label">Semester</InputLabel>
          <Select
            labelId="iat-semester-select-label"
            value={selectedSemester ?? ""}
            onChange={handleSemesterChange}
            label="Semester"
            displayEmpty
          >
            {iatData.map((sem) => (
              <MenuItem key={sem.semester} value={sem.semester}>
                Semester {sem.semester}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </Stack>

      {loading && (
        <Typography variant="body2" color="text.secondary" align="center" sx={{ py: 3 }}>
          Loading IAT marks...
        </Typography>
      )}

      {!loading && error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {!loading && !error && (() => {
        const iatSummary = summarizeIatSubjects(getSubjectsForSemester());
        return (
          <>
            {iatSummary && (
              <Paper
                elevation={0}
                sx={{
                  p: 2,
                  mb: 2,
                  borderRadius: 2,
                  border: "1px solid",
                  borderColor: iatSummary.averagePercent >= 40 ? "primary.main" : "warning.main",
                }}
              >
                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  justifyContent="space-between"
                  alignItems={{ xs: "flex-start", sm: "center" }}
                  spacing={1}
                  mb={1}
                >
                  <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                    <Typography variant="subtitle1" fontWeight={700}>
                      Internal Average: {iatSummary.averageScore}/{iatSummary.maxPerTest} ({iatSummary.averagePercent}%)
                    </Typography>
                    <Chip
                      size="small"
                      color={iatSummary.averagePercent >= 60 ? "success" : iatSummary.averagePercent >= 40 ? "info" : "warning"}
                      label={iatSummary.averagePercent >= 40 ? "Pass-Eligible (≥ 40%)" : "Needs Improvement (< 40%)"}
                    />
                  </Stack>
                  <Button
                    component={Link}
                    to="/campus-buddy"
                    size="small"
                    variant="outlined"
                    startIcon={<AssistantIcon fontSize="small" />}
                    sx={{ textTransform: "none" }}
                  >
                    Ask MSW Assistant
                  </Button>
                </Stack>
                <LinearProgress
                  variant="determinate"
                  value={Math.min(100, iatSummary.averagePercent)}
                  color={iatSummary.averagePercent >= 60 ? "success" : iatSummary.averagePercent >= 40 ? "primary" : "warning"}
                  sx={{ height: 8, borderRadius: 4, mb: iatSummary.pendingTargets.length > 0 ? 1.2 : 0 }}
                />
                {iatSummary.pendingTargets.length > 0 && (
                  <Stack spacing={0.5}>
                    {iatSummary.pendingTargets.map((item) => (
                      <Typography key={item.subjectName} variant="caption" color="text.secondary">
                        <strong>{item.subjectName}</strong> (IAT 1: {item.iat1}/50) — Pending IAT 2 target:{" "}
                        {item.needForPass === null ? "40% unreachable alone" : `${item.needForPass}/50 for 40% Pass`}
                        {" • "}
                        {item.needForFirstClass === null ? "60% exceeds max 50" : `${item.needForFirstClass}/50 for 60%`}
                      </Typography>
                    ))}
                  </Stack>
                )}
              </Paper>
            )}
            <TableContainer sx={{ border: "1px solid gray", overflowX: "auto" }}>
        <Table sx={{ minWidth: { xs: 640, md: "100%" } }}>
          <TableHead>
            <TableRow>
              <TableCell sx={{ border: "1px solid gray", display: { xs: "none", sm: "table-cell" } }}>
                Subject Code
              </TableCell>
              <TableCell sx={{ border: "1px solid gray" }}>
                Subject Name
              </TableCell>
              <TableCell sx={{ border: "1px solid gray" }}>IAT 1(Out of 50)</TableCell>
              <TableCell sx={{ border: "1px solid gray" }}>IAT 2(Out of 50)</TableCell>
              <TableCell sx={{ border: "1px solid gray" }}>IAT Avg(Out of 50)</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {getSubjectsForSemester().length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} align="center" sx={{ border: "1px solid gray", py: 3 }}>
                  No IAT data available for the selected semester.
                </TableCell>
              </TableRow>
            ) : (
            getSubjectsForSemester().map((subject) => (
              <TableRow key={subject.subjectCode}>
                <TableCell sx={{ border: "1px solid gray", display: { xs: "none", sm: "table-cell" } }}>
                  {subject.subjectCode}
                </TableCell>
                <TableCell sx={{ border: "1px solid gray" }}>
                  {subject.subjectName}
                </TableCell>
                <TableCell sx={{ border: "1px solid gray" }}>
                    {getIatMarks(subject.subjectCode, 1)}
                </TableCell>
                <TableCell sx={{ border: "1px solid gray" }}>
                    {getIatMarks(subject.subjectCode, 2)}
                </TableCell>
                <TableCell sx={{ border: "1px solid gray" }}>
                    {getIatMarks(subject.subjectCode, 3)}
                </TableCell>
              </TableRow>
            ))
            )}
          </TableBody>
        </Table>
      </TableContainer>
          </>
        );
      })()}
    </Container>
  );
};

export default Iat;