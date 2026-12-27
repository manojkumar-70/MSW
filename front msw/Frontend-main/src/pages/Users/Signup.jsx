import { useState } from "react";
import { Alert, Button, Container, MenuItem, Paper, Stack, TextField, Typography } from "@mui/material";
import { Link } from "react-router-dom";
import PasswordField from "../../components/PasswordField";
import api from "../../utils/axios";

export default function Signup() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    if (!data.name.trim()) return setError("Enter your full name.");
    if (data.password !== data.passwordConfirm) return setError("Passwords do not match.");
    setBusy(true);
    setError("");
    try {
      await api.post("/users/signup", {
        ...data, name: data.name.trim(), roleName: "student", department: "MSW",
      });
      setDone(true);
    } catch (err) {
      setError(err.message || "Registration failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Container maxWidth="sm" sx={{ py: 5 }}>
      <Paper sx={{ p: { xs: 2, sm: 4 } }}>
        <Typography color="text.secondary">SEVA Master of Social Work College, Raichur</Typography>
        <Typography variant="h4" component="h1" my={2}>Student registration</Typography>
        {done ? <Alert severity="success">Account created. Sign in to continue.</Alert> : (
          <Stack component="form" spacing={2} onSubmit={submit}>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField label="Full name" name="name" autoComplete="name" required />
            <TextField label="Email" name="email" type="email" autoComplete="email" required />
            <TextField label="Semester" select name="semester" defaultValue="" required>
              {[1, 2, 3, 4].map(n => <MenuItem key={n} value={n}>Semester {n}</MenuItem>)}
            </TextField>
            <PasswordField label="Password" name="password" autoComplete="new-password"
              inputProps={{ minLength: 8 }} helperText="Use at least 8 characters." required />
            <PasswordField label="Confirm password" name="passwordConfirm" autoComplete="new-password" required />
            <Button variant="contained" disabled={busy} type="submit">{busy ? "Creating account…" : "Create account"}</Button>
          </Stack>
        )}
        <Button component={Link} to="/login" sx={{ mt: 2 }}>Sign in</Button>
      </Paper>
    </Container>
  );
}
