import { initializeFirebase, firebaseReady, watchAuth, signInGoogle, signInEmail, registerEmail, signOutUser, loadWorkspace, saveWorkspace } from "./firebase.js";

const $ = id => document.getElementById(id);
const KEY = { domains:"kafi_mail_domains_v3", drafts:"kafi_mail_drafts_v3", sent:"kafi_mail_sent_v3", endpoint:"kafi_mail_endpoint_v3" };
let creating = false;
let currentUser = null;
let saveTimer = null;
let saveQueue = Promise.resolve();

function showError(message){ $("authError").textContent = message || "Something went wrong. Please try again."; }
function setMode(create){
  creating = create;
  $("authTitle").textContent = create ? "Create your account" : "Welcome back";
  $("authCopy").textContent = create ? "Create a secure account for your mail workspace." : "Sign in to access your personal mail workspace.";
  $("nameField").classList.toggle("hidden", !create);
  $("authName").required = create;
  $("authPassword").autocomplete = create ? "new-password" : "current-password";
  $("authSubmit").textContent = create ? "Create account" : "Sign in";
  $("authSwitchText").textContent = create ? "Already have an account?" : "New to KAFI MAIL?";
  $("authModeToggle").textContent = create ? "Sign in" : "Create account";
  showError("");
}
function read(key,fallback){try{return JSON.parse(localStorage.getItem(key)) ?? fallback}catch{return fallback}}
function writeWorkspace(data){
  localStorage.setItem(KEY.domains,JSON.stringify(data.domains?.length ? data.domains : read(KEY.domains,[{domain:"kafi.dev.bd",addresses:["reply@kafi.dev.bd","send@kafi.dev.bd"],verified:false}])));
  localStorage.setItem(KEY.drafts,JSON.stringify(data.drafts||[]));
  localStorage.setItem(KEY.sent,JSON.stringify(data.sent||[]));
  localStorage.setItem(KEY.endpoint,data.endpoint||"");
}
function snapshot(){
  return {
    domains:read(KEY.domains,[]), drafts:read(KEY.drafts,[]), sent:read(KEY.sent,[]),
    endpoint:localStorage.getItem(KEY.endpoint)||""
  };
}
function scheduleCloudSave(){
  if(!currentUser)return;
  clearTimeout(saveTimer);
  saveTimer=setTimeout(()=>{
    const data=snapshot();
    saveQueue=saveQueue.then(()=>saveWorkspace(currentUser.uid,data)).catch(error=>console.error("KAFI MAIL cloud save failed:",error));
  },450);
}
async function enterWorkspace(user){
  currentUser=user;
  $("userName").textContent=user.displayName || user.email?.split("@")[0] || "Account";
  $("userAvatar").textContent=(user.displayName || user.email || "U").charAt(0).toUpperCase();
  const cloud=await loadWorkspace(user.uid);
  writeWorkspace(cloud);
  document.body.classList.remove("auth-required");
  $("authScreen").style.display="none";
  window.dispatchEvent(new CustomEvent("kafi:workspace-loaded"));
  window.addEventListener("kafi:workspace-change",scheduleCloudSave);
  // Seed a new account's initial workspace in Firestore.
  if(!cloud.domains.length && !cloud.drafts.length && !cloud.sent.length) scheduleCloudSave();
}
async function start(){
  if(!firebaseReady()){
    showError("Firebase config is missing. Add your Web App config in js/firebase-config.js, then reload.");
    $("authTitle").textContent="Firebase setup required";
    $("authCopy").textContent="Connect your Firebase project before signing in.";
    $("authForm").style.display="none";
    $("googleLogin").style.display="none";
    $("authModeToggle").style.display="none";
    return;
  }
  initializeFirebase();
  watchAuth(async user=>{
    if(user){
      try{await enterWorkspace(user)}catch(error){showError(error.message)}
    }else{
      currentUser=null;
      document.body.classList.add("auth-required");
      $("authScreen").style.display="flex";
    }
  });
}
$("authModeToggle").addEventListener("click",()=>setMode(!creating));
$("authForm").addEventListener("submit",async event=>{
  event.preventDefault();showError("");$("authSubmit").disabled=true;
  try{
    const email=$("authEmail").value.trim();
    const password=$("authPassword").value;
    if(creating) await registerEmail($("authName").value.trim(),email,password);
    else await signInEmail(email,password);
  }catch(error){showError(error.code==="auth/email-already-in-use"?"This email already has an account. Sign in instead.":error.code==="auth/weak-password"?"Use a password with at least 6 characters.":error.code==="auth/invalid-credential"?"Email or password is incorrect.":error.message)}
  finally{$("authSubmit").disabled=false}
});
$("googleLogin").addEventListener("click",async()=>{
  showError("");$("googleLogin").disabled=true;
  try{await signInGoogle()}catch(error){showError(error.message)}
  finally{$("googleLogin").disabled=false}
});
$("logoutButton").addEventListener("click",async()=>{
  window.removeEventListener("kafi:workspace-change",scheduleCloudSave);
  await saveQueue.catch(()=>{});
  await signOutUser();
});
setMode(false);
start().catch(error=>showError(error.message));
