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
import api from "../../utils/axios";
import { summarizeExternalSubjects } from "../../utils/scoreCalculator";
import logger from "../../utils/logger.js";

const External = () => {
  const { user } = useContext(AuthContext);
  const theme = useTheme();
  const isSmDown = useMediaQuery(theme.breakpoints.down("sm"));
  const [searchParams] = useSearchParams();
  const menteeId = searchParams.get('menteeId');
  
  const [externalData, setExternalData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedSemester, setSelectedSemester] = useState(null);
  const availableSemesters = [1, 2, 3, 4, 5, 6, 7, 8];

  const fetchExternalData = useCallback(async () => {
    // Use menteeId from URL params if available, otherwise use logged-in user ID
    const userId = menteeId || user?._id;
    
    if (!userId) {
      setError("User not authenticated or mentee ID not provided.");
      setLoading(false);
      return;
    }

    try {
      logger.info(`Fetching external marks for user ID: ${userId} (${menteeId ? 'menteeId from URL' : 'logged-in user'})`);
      
      const response = await api.get(`/students/external/${userId}`);
      
      logger.info("Response data:", response.data);
      
      if (response.data && response.data.data && response.data.data.external) {
        const data = response.data.data.external;
        if (data.semesters && data.semesters.length > 0) {
          setExternalData(data.semesters);
          setSelectedSemester(data.semesters[0].semester);
        } else {
          setExternalData([data]);
          setSelectedSemester(1); // Default to first semester
        }
      } else {
        setExternalData([]);
        setSelectedSemester(1); // Default to first semester
      }

      setLoading(false);
    } catch (err) {
      logger.error("Error fetching external marks:", err);
      
      // For any error, including 404, just show an empty table
      setExternalData([{passingDate: null, sgpa: null, subjects: []}]);
      setSelectedSemester(1); // Default to first semester
      setLoading(false);
    }
  }, [user?._id, menteeId]);

  useEffect(() => {
    fetchExternalData();
  }, [fetchExternalData]);

  const handleSemesterChange = (event) => {
    setSelectedSemester(parseInt(event.target.value, 10));
  };

  const getSubjectsForSemester = () => {
    if (!selectedSemester) return [];
    const semesterData = externalData.find((s) => s.semester === selectedSemester);
    if (!semesterData) return [];

    const subjectsMap = new Map();
    semesterData.subjects.forEach((subject) => {
      subjectsMap.set(subject.subjectCode, subject);
    });
    return Array.from(subjectsMap.values());
  };

  // Get the CGPA for the current semester
  const getSemesterCGPA = () => {
    if (!selectedSemester) return null;
    const semesterData = externalData.find((s) => s.semester === selectedSemester);
    if (!semesterData || !semesterData.subjects || semesterData.subjects.length === 0) return null;
    
    // Get CGPA from the first subject that has it (assuming all subjects in a semester have the same CGPA)
    const subjectWithCGPA = semesterData.subjects.find(subject => subject.cgpa);
    return subjectWithCGPA ? subjectWithCGPA.cgpa : null;
  };

  return (
    <Container maxWidth="lg" sx={{ px: { xs: 1.5, sm: 3 }, py: { xs: 2, sm: 3 } }}>
      <Typography variant={isSmDown ? "h5" : "h4"} component="h1" gutterBottom align="center">
        External Marks Report
      </Typography>

      <Stack direction={{ xs: "column", sm: "row" }} sx={{ mb: 2, justifyContent: "center" }}>
        <FormControl size="small" sx={{ minWidth: { xs: "100%", sm: 220 } }}>
          <InputLabel id="external-semester-select-label">Semester</InputLabel>
          <Select
            labelId="external-semester-select-label"
            value={selectedSemester || ""}
            onChange={handleSemesterChange}
            label="Semester"
            displayEmpty
          >
            {availableSemesters.map((sem) => (
              <MenuItem key={sem} value={sem}>
                Semester {sem}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </Stack>

      {loading && (
        <Typography variant="body2" color="text.secondary" align="center" sx={{ py: 3 }}>
          Loading external marks...
        </Typography>
      )}

      {!loading && error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {!loading && (() => {
        const extSummary = summarizeExternalSubjects(getSubjectsForSemester());
        return (
          <>
            {extSummary && (
              <Paper
                elevation={0}
                sx={{
                  p: 2,
                  mb: 2,
                  borderRadius: 2,
                  border: "1px solid",
                  borderColor: extSummary.failedCount === 0 ? "success.main" : "warning.main",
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
                      Semester Total: {extSummary.totalObtained}/{extSummary.totalMax} ({extSummary.overallPercent}%)
                    </Typography>
                    <Chip
                      size="small"
                      color={extSummary.failedCount === 0 ? "success" : "warning"}
                      label={extSummary.gradeLabel}
                    />
                    <Chip
                      size="small"
                      variant="outlined"
                      label={`Passed: ${extSummary.passedCount}/${extSummary.scoredCount}`}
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
                  value={Math.min(100, extSummary.overallPercent)}
                  color={extSummary.failedCount === 0 ? "success" : "warning"}
                  sx={{ height: 8, borderRadius: 4 }}
                />
              </Paper>
            )}
            <TableContainer sx={{ border: "1px solid gray", overflowX: "auto" }}>
        <Table sx={{ minWidth: { xs: 920, md: "100%" } }}>
          <TableHead>
            <TableRow>
              <TableCell sx={{ border: "1px solid gray", fontWeight: "bold" }}>
                Subject Code
              </TableCell>
              <TableCell sx={{ border: "1px solid gray", fontWeight: "bold" }}>
                Subject Name
              </TableCell>
              <TableCell sx={{ border: "1px solid gray", fontWeight: "bold" }}>
                Internal Marks
              </TableCell>
              <TableCell sx={{ border: "1px solid gray", fontWeight: "bold" }}>
                External Marks
              </TableCell>
              <TableCell sx={{ border: "1px solid gray", fontWeight: "bold" }}>
                Total
              </TableCell>
              <TableCell sx={{ border: "1px solid gray", fontWeight: "bold", display: { xs: "none", sm: "table-cell" } }}>
                Attempt
              </TableCell>
              <TableCell sx={{ border: "1px solid gray", fontWeight: "bold", display: { xs: "none", md: "table-cell" } }}>
                Result
              </TableCell>
              <TableCell sx={{ border: "1px solid gray", fontWeight: "bold", display: { xs: "none", md: "table-cell" } }}>
                Completion Date
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {getSubjectsForSemester().length > 0 ? (
              getSubjectsForSemester().map((subject) => (
                <TableRow key={subject.subjectCode}>
                  <TableCell sx={{ border: "1px solid gray" }}>
                    {subject.subjectCode}
                  </TableCell>
                  <TableCell sx={{ border: "1px solid gray" }}>
                    {subject.subjectName}
                  </TableCell>
                  <TableCell sx={{ border: "1px solid gray" }}>
                    {subject.internalMarks ?? "-"}
                  </TableCell>
                  <TableCell sx={{ border: "1px solid gray" }}>
                    {subject.externalMarks ?? "-"}
                  </TableCell>
                  <TableCell sx={{ border: "1px solid gray" }}>
                    {subject.total ?? "-"}
                  </TableCell>
                  <TableCell sx={{ border: "1px solid gray", display: { xs: "none", sm: "table-cell" } }}>
                    {subject.attempt || "1"}
                  </TableCell>
                  <TableCell sx={{ 
                    border: "1px solid gray",
                    color: subject.result === "PASS" ? "success.main" : "error.main",
                    fontWeight: "bold",
                    display: { xs: "none", md: "table-cell" }
                  }}>
                    {subject.result || "-"}
                  </TableCell>
                  <TableCell sx={{ border: "1px solid gray", display: { xs: "none", md: "table-cell" } }}>
                    {externalData.find(s => s.semester === selectedSemester)?.passingDate || "-"}
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={8} align="center" sx={{ py: 3 }}>
                  No external marks data available for this semester.
                </TableCell>
              </TableRow>
            )}
            
            {/* CGPA Row - only show if there's data and a CGPA value */}
            {getSubjectsForSemester().length > 0 && (
              <TableRow>
                <TableCell 
                  colSpan={8}
                  align="center"
                  sx={{
                    border: "1px solid gray",
                    fontWeight: "bold",
                    bgcolor: "action.hover"
                  }}
                >
                  SGPA: {
                    (() => {
                      const semesterObj = externalData.find(s => s.semester === selectedSemester);
                      return semesterObj?.sgpa ?? "-";
                    })()
                  }
                </TableCell>
              </TableRow>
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

export default External;