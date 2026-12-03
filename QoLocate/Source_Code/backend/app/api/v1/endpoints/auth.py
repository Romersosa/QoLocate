from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, EmailStr, field_validator
from typing import Optional

from app.core.password_policy import validate_password
from app.services.auth_service import AuthService


router = APIRouter()
auth_service = AuthService()


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    gender: str
    # Consent fields are optional so an older build of the app keeps working
    # against a newer server: it simply records no consent rather than being
    # rejected with a 422. The current app always sends both.
    policy_version: str | None = None
    data_processing_consent: bool = False

    _check_password = field_validator("password")(validate_password)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class VerifyOtpRequest(BaseModel):
    email: EmailStr
    code: str


class ResendOtpRequest(BaseModel):
    email: EmailStr


class ApiResponse(BaseModel):
    data: dict
    success: bool = True
    message: Optional[str] = None


@router.post("/register", response_model=ApiResponse)
async def register(request: RegisterRequest):
    """Register a new user and send OTP to their email."""
    try:
        result = await auth_service.register(
            request.email,
            request.password,
            full_name=request.full_name,
            gender=request.gender,
            policy_version=request.policy_version,
            data_processing_consent=request.data_processing_consent,
        )
        return ApiResponse(data=result, message="OTP sent to your email")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/verify-otp", response_model=ApiResponse)
async def verify_otp(request: VerifyOtpRequest):
    """Verify the 6-digit OTP and return a JWT on success."""
    try:
        result = await auth_service.verify_otp(request.email, request.code)
        return ApiResponse(data=result, message="Email verified successfully")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/resend-otp", response_model=ApiResponse)
async def resend_otp(request: ResendOtpRequest):
    """Resend OTP to an unverified email."""
    try:
        await auth_service.resend_otp(request.email)
        return ApiResponse(data={}, message="OTP resent to your email")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/login", response_model=ApiResponse)
async def login(request: LoginRequest):
    """Login with email and password."""
    try:
        result = await auth_service.login(request.email, request.password)
        return ApiResponse(data=result)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=401, detail=str(e))


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    code: str
    new_password: str

    _check_password = field_validator("new_password")(validate_password)


@router.post("/forgot-password", response_model=ApiResponse)
async def forgot_password(request: ForgotPasswordRequest):
    """Send a password-reset OTP to the given email."""
    try:
        await auth_service.forgot_password(request.email)
        return ApiResponse(data={}, message="Reset code sent to your email")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/reset-password", response_model=ApiResponse)
async def reset_password(request: ResetPasswordRequest):
    """Verify OTP and set a new password."""
    try:
        await auth_service.reset_password(request.email, request.code, request.new_password)
        return ApiResponse(data={}, message="Password reset successfully")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str

    _check_password = field_validator("new_password")(validate_password)


@router.post("/change-password", response_model=ApiResponse)
async def change_password(
    request: ChangePasswordRequest,
    user_id: str = Depends(auth_service.get_current_user),
):
    """Change the signed-in user's password.

    Needs no OTP — possession of the current password is the proof — but the
    current password is still required, so a stolen JWT alone cannot lock the
    real owner out of their own account.
    """
    try:
        await auth_service.change_password(
            user_id, request.current_password, request.new_password
        )
        return ApiResponse(data={}, message="Password changed successfully")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


class DeleteAccountRequest(BaseModel):
    password: str


@router.post("/delete-account", response_model=ApiResponse)
async def delete_account(
    request: DeleteAccountRequest,
    user_id: str = Depends(auth_service.get_current_user),
):
    """Permanently delete the signed-in user's account (password required)."""
    await auth_service.delete_account(user_id, request.password)
    return ApiResponse(data={}, message="Account deleted")


@router.post("/logout")
async def logout():
    """Logout the current user."""
    return {"success": True, "message": "Logged out successfully"}


@router.get("/me", response_model=ApiResponse)
async def get_current_user(user_id: str = Depends(auth_service.get_current_user)):
    """Get the current authenticated user."""
    try:
        user = await auth_service.get_user(user_id)
        return ApiResponse(data=user)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=404, detail=str(e))
