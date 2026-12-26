from django import forms
from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.contrib.auth.forms import ReadOnlyPasswordHashField
from django.contrib.auth.password_validation import validate_password

from .models import User


class StaffCreationForm(forms.ModelForm):
    password = forms.CharField(widget=forms.PasswordInput, validators=[validate_password])

    class Meta:
        model = User
        fields = ["phone", "full_name"]

    def save(self, commit=True):
        user = super().save(commit=False)
        user.role, user.is_staff = User.Role.ADMIN, True
        user.set_password(self.cleaned_data["password"])
        if commit:
            user.save()
        return user


class UserForm(forms.ModelForm):
    password = ReadOnlyPasswordHashField()

    class Meta:
        model = User
        fields = ["phone", "password", "full_name", "is_active"]


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    """Creates staff accounts. Marketplace users register through the API."""

    form = UserForm
    add_form = StaffCreationForm
    ordering = ["-id"]
    list_display = ["phone", "full_name", "role", "is_active", "is_staff"]
    list_filter = ["role", "is_active"]
    search_fields = ["phone", "full_name"]
    filter_horizontal = []
    fieldsets = [(None, {"fields": ["phone", "password", "full_name", "is_active"]})]
    add_fieldsets = [(None, {"fields": ["phone", "full_name", "password"]})]
