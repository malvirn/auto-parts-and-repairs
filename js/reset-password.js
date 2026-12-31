import supabase from "./supabaseClient.js";

const form = document.getElementById("reset-form");
const message = document.getElementById("reset-message");
const submit = document.getElementById("reset-submit");
let recoverySessionReady = false;
let recoveryEventReceived = false;

function showMessage(text, tone) {
  message.textContent = text;
  message.dataset.tone = tone;
}

function allowPasswordChange() {
  recoverySessionReady = true;
  form.hidden = false;
  showMessage("Reset link verified. Enter your new password.", "success");
}

supabase.auth.onAuthStateChange((event, session) => {
  if (event === "PASSWORD_RECOVERY" && session) {
    recoveryEventReceived = true;
    allowPasswordChange();
  }
});

const hashParams = new URLSearchParams(window.location.hash.slice(1));
const queryParams = new URLSearchParams(window.location.search);
const recoveryUrl = hashParams.get("type") === "recovery"
  || queryParams.get("type") === "recovery"
  || queryParams.has("code")
  || queryParams.has("token_hash");

async function establishRecoverySession() {
  let session = null;
  let recoveryCredentialVerified = false;

  // Supabase email templates can deliver either a PKCE code or a hashed OTP.
  if (queryParams.has("token_hash") && queryParams.get("type") === "recovery") {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: queryParams.get("token_hash"),
      type: "recovery",
    });
    if (error) throw error;
    session = data?.session || null;
    recoveryCredentialVerified = Boolean(session);
  } else if (queryParams.has("code")) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(queryParams.get("code"));
    if (error) throw error;
    session = data?.session || null;
    recoveryCredentialVerified = Boolean(session);
  } else if (hashParams.get("type") === "recovery"
      && hashParams.get("access_token")
      && hashParams.get("refresh_token")) {
    const { data, error } = await supabase.auth.setSession({
      access_token: hashParams.get("access_token"),
      refresh_token: hashParams.get("refresh_token"),
    });
    if (error) throw error;
    session = data?.session || null;
    recoveryCredentialVerified = Boolean(session);
  }

  // When Supabase's URL detector has already consumed the fragment, its
  // PASSWORD_RECOVERY event is the proof that this is a recovery session.
  if (!session) {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    session = data?.session || null;
  }

  if (session && (recoveryCredentialVerified || recoveryEventReceived)) {
    allowPasswordChange();
    return;
  }
  if (!recoverySessionReady) {
    showMessage("This reset link is invalid or has expired. Request a new one from the sign-in page.", "error");
  }
}

try {
  await establishRecoverySession();
} catch (error) {
  console.error("Couldn't verify password reset link:", error);
  showMessage(`Couldn't verify this reset link: ${error.message || String(error)}`, "error");
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  if (!recoverySessionReady) {
    showMessage("This reset link is no longer valid. Request a new one from the sign-in page.", "error");
    return;
  }

  const password = document.getElementById("new-password").value;
  const confirmation = document.getElementById("confirm-password").value;
  if (password.length < 8) {
    showMessage("Use at least 8 characters for your new password.", "error");
    return;
  }
  if (password !== confirmation) {
    showMessage("The passwords do not match.", "error");
    return;
  }

  submit.disabled = true;
  showMessage("Updating your password…", "info");
  try {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
    if (signOutError) throw new Error(`Password changed, but this session could not be signed out: ${signOutError.message}`);
    window.location.replace("../login.html?password=updated");
  } catch (error) {
    console.error("Couldn't complete password reset:", error);
    showMessage(`Couldn't update the password: ${error.message || String(error)}`, "error");
    submit.disabled = false;
  }
});
