import PropTypes from 'prop-types';
// form
import { useFormContext, Controller } from 'react-hook-form';
// @mui
import { TextField } from '@mui/material';
import PasswordField from '../PasswordField';

// ----------------------------------------------------------------------

RHFTextField.propTypes = {
  name: PropTypes.string,
};

export default function RHFTextField({ name, ...other }) {
  const { control } = useFormContext();
  const FieldComponent = other.type === 'password' ? PasswordField : TextField;

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState: { error } }) => (
        <FieldComponent {...field} fullWidth error={!!error} helperText={error?.message} {...other} />
      )}
    />
  );
}
