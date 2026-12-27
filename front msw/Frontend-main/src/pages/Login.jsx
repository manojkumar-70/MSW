import {
  Box,
  Typography,
  Container,
  TextField,
  Alert,
  Button,
  CircularProgress,
  Grid,
  Stack,
  Link,
  useTheme,
} from "@mui/material";
import { useContext, useRef, useState } from "react";
import { loginCall, safeReturnPath } from "../apiCalls";
import { AuthContext } from "../context/AuthContext";
import Page from "../components/Page";
import { Link as RouterLink, useLocation, useNavigate } from "react-router-dom";

import LoginIllustration from "../assets/illustration_login";
import PasswordField from "../components/PasswordField";

const sidelogo = "/logo.svg";

const Login = () => {
  const RELEASE_ANNOUNCEMENT_SESSION_KEY = "showMsw20Announcement";
  const navigate = useNavigate();
  const location = useLocation();
  const email = useRef();
  const password = useRef();
  const { isFetching, dispatch } = useContext(AuthContext);
  const theme = useTheme();
  const isLight = theme.palette.mode === 'light';
  const from = location.state?.from;
  const redirectParam = new URLSearchParams(location.search).get("redirect");

  const [error, setError] = useState("");

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await loginCall(
        { email: email.current.value.trim(), password: password.current.value },
        dispatch
      );
      sessionStorage.setItem(RELEASE_ANNOUNCEMENT_SESSION_KEY, "true");
      const savedRedirectPath = sessionStorage.getItem("postLoginRedirectPath");
      const redirectPath =
        redirectParam ||
        savedRedirectPath ||
        (from ? `${from.pathname || "/"}${from.search || ""}` : "/");

      sessionStorage.removeItem("postLoginRedirectPath");
      navigate(safeReturnPath(redirectPath), { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || "Sign-in failed. Check your connection and try again.");
    }
  };

  return (
    <Page title="Login">
      <Container maxWidth="xl" sx={{ px: { xs: 2, sm: 3, md: 0 } }}>
        <Grid
          container
          spacing={{ xs: 1.5, md: 2 }}
          sx={{ minHeight: "100dvh", height: { md: "100vh" } }}
        >
          <Grid
            item
            xs={12}
            md={6}
            sx={{
              display: { xs: "none", md: "flex" },
              alignItems: "center",
              justifyContent: "center",
              p: 4,
            }}
          >
            <LoginIllustration sx={{ width: "100%", maxWidth: 540 }} />
          </Grid>
          <Grid
            item
            xs={12}
            md={6}
            sx={{
              py: { xs: 3, sm: 4, md: 8 },
              px: { xs: 1, sm: 3, md: 8 },
              display: "flex",
              alignItems: { xs: "flex-start", md: "center" },
            }}
          >
            <Box
              sx={{
                width: "100%",
                display: "flex",
                flexDirection: "column",
                gap: 3,
              }}
            >
              <Box
                component="form"
                onSubmit={handleLogin}
                display="flex"
                flexDirection="column"
                width="100%"
                maxWidth={{ xs: "100%", sm: 460, md: 500 }}
                mx="auto"
              >
                <Stack spacing={{ xs: 2.5, sm: 3 }} mb={3}>
                  <Box
                    display="flex"
                    justifyContent="flex-start"
                    alignItems="center"
                    mb={1}
                  >
                    <img
                      src={sidelogo}
                      alt="MSW Logo"
                      style={{
                        width: "clamp(120px, 34vw, 150px)",
                        filter: "none",
                      }}
                    />
                  </Box>
                  <Box>
                    <Typography
                      variant="h4"
                      component="h1"
                      fontWeight={700}
                      sx={{ fontSize: { xs: "1.75rem", sm: "2rem" }, mb: 0.75 }}
                    >
                      Sign in to MSW
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      SEVA Master of Social Work College, Raichur<br />Affiliated to Raichur University, Raichur
                    </Typography>
                  </Box>
                  <Box
                    sx={{
                      display: { xs: "flex", md: "none" },
                      justifyContent: "center",
                      width: "100%",
                      mt: -0.5,
                      mb: 0.5,
                    }}
                  >
                    <LoginIllustration sx={{ width: "100%", maxWidth: 320 }} />
                  </Box>
                  {error && <Alert severity="error">{error}</Alert>}
                  <TextField
                    label="Email"
                    required
                    type="email"
                    variant="outlined"
                    fullWidth
                    inputRef={email}
                    autoComplete="email"
                  />
                  <PasswordField
                    label="Password"
                    variant="outlined"
                    fullWidth
                    required
                    inputRef={password}
                    autoComplete="current-password"
                  />

                  <Box display="flex" justifyContent="space-between" flexWrap="wrap" gap={1}>
                    <Link component={RouterLink} to="/signup" underline="hover">Student registration</Link>
                    <Link component={RouterLink} to="/forgot-password" underline="hover">
                      Forgot Password?
                    </Link>
                  </Box>

                  <Button
                    type="submit"
                    variant="contained"
                    color={isLight ? "primary" : "info"}
                    size="large"
                    fullWidth
                    disabled={isFetching}
                    sx={{ borderRadius: 999, py: 1.4 }}
                    startIcon={
                      isFetching ? <CircularProgress size={20} /> : null
                    }
                  >
                    {isFetching ? "Signing in..." : "Sign in"}
                  </Button>
                </Stack>

              </Box>
            </Box>
          </Grid>
        </Grid>
      </Container>
    </Page>
  );
};

export default Login;
