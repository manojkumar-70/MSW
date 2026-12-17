import { useState } from "react";
import PropTypes from "prop-types";
import { IconButton, InputAdornment, TextField } from "@mui/material";
import Visibility from "@mui/icons-material/Visibility";
import VisibilityOff from "@mui/icons-material/VisibilityOff";

PasswordField.propTypes = {
  InputProps: PropTypes.object,
  disabled: PropTypes.bool,
};

/**
 * Reusable MUI TextField with a built-in visibility toggle for password inputs.
 */
export default function PasswordField({ InputProps, disabled, ...other }) {
  const [showPassword, setShowPassword] = useState(false);

  const toggleVisibility = () => {
    setShowPassword((prev) => !prev);
  };

  return (
    <TextField
      {...other}
      disabled={disabled}
      type={showPassword ? "text" : "password"}
      InputProps={{
        ...InputProps,
        endAdornment: (
          <>
            {InputProps?.endAdornment}
            <InputAdornment position="end">
              <IconButton
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={toggleVisibility}
                onMouseDown={(event) => event.preventDefault()}
                edge="end"
                size="small"
                disabled={disabled}
              >
                {showPassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
              </IconButton>
            </InputAdornment>
          </>
        ),
      }}
    />
  );
}
