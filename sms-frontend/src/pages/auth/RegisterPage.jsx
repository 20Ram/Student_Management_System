import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import AuthLayout from "../../layouts/AuthLayout";
import TextField from "../../components/forms/TextField";
import SelectField from "../../components/forms/SelectField";
import Button from "../../components/common/Button";
import Alert from "../../components/common/Alert";
import { registerUser } from "../../features/auth/authThunks";
import { applyFieldErrors } from "../../utils/errors";
import { emailRules, numberRule, requiredText } from "../../utils/validation";
import { ROLES } from "../../utils/constants";

const FIELD_MAP = {
  name: "name",
  email: "email",
  roll: "role",
  age: "age",
  course: "course",
  department: "department",
};

export default function RegisterPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState(null);
  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      name: "",
      email: "",
      role: ROLES.STUDENT,
      age: "",
      course: "",
      department: "",
    },
  });
  const role = watch("role");

  const onSubmit = async (v) => {
    setServerError(null);
    // RegisterRequestDto. `Roll` is the backend's name for the role; Marks is intentionally not collected.
    const dto = { Name: v.name.trim(), Email: v.email.trim(), Roll: v.role };
    if (v.age !== "") dto.Age = Number(v.age);
    if (v.role === ROLES.STUDENT && v.course.trim())
      dto.Course = v.course.trim();
    if (v.role === ROLES.TEACHER && v.department.trim())
      dto.Department = v.department.trim();
    try {
      await dispatch(registerUser(dto)).unwrap();
      navigate("/verify-otp");
    } catch (e) {
      if (!applyFieldErrors(setError, e, FIELD_MAP)) setServerError(e.message);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="We'll email a code to verify your address before you can sign in."
      footer={
        <>
          Already registered?{" "}
          <Link
            to="/login"
            className="font-semibold text-indigo-700 hover:underline"
          >
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {serverError && <Alert type="error">{serverError}</Alert>}
        <TextField
          label="Full name"
          autoComplete="name"
          required
          error={errors.name?.message}
          {...register("name", requiredText("Name"))}
        />
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          required
          error={errors.email?.message}
          {...register("email", emailRules)}
        />
        <SelectField
          label="I am a"
          required
          options={[ROLES.STUDENT, ROLES.TEACHER]}
          error={errors.role?.message}
          {...register("role", { required: "Choose a role" })}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Age"
            type="number"
            inputMode="numeric"
            min="0"
            error={errors.age?.message}
            {...register(
              "age",
              numberRule({ label: "Age", min: 1, max: 120, required: false }),
            )}
          />
          {role === ROLES.STUDENT ? (
            <TextField
              label="Course"
              error={errors.course?.message}
              {...register("course")}
            />
          ) : (
            <TextField
              label="Department"
              error={errors.department?.message}
              {...register("department")}
            />
          )}
        </div>
        <Button type="submit" className="w-full" loading={isSubmitting}>
          Send verification code
        </Button>
      </form>
    </AuthLayout>
  );
}
