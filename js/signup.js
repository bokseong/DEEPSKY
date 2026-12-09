import { auth, authPersistenceReady, ensureAppCheckToken, loginWithReturnUrl, safeInternalReturnTarget, updateCurrentProfile } from "./common.js?v=20261209-app-check-enterprise";
import { createUserWithEmailAndPassword, onAuthStateChanged, sendEmailVerification, signOut } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

const returnTarget=safeInternalReturnTarget(new URLSearchParams(location.search).get("returnTo"));
const loginTarget=loginWithReturnUrl(returnTarget);

onAuthStateChanged(auth,user=>{
  if(!user)return;
  const emailInput=document.getElementById("email");
  emailInput.value=user.email||"";
  emailInput.readOnly=true;
  [
    ["password", "password-label"],
    ["password-confirm", "password-confirm-label"]
  ].forEach(([inputId, labelId])=>{
    const input=document.getElementById(inputId);
    input.required=false;
    input.hidden=true;
    document.getElementById(labelId).hidden=true;
  });
});
document.getElementById("signup-form").addEventListener("submit",async e=>{
  e.preventDefault();
  const btn=document.getElementById("submit-btn");
  btn.disabled=true;
  try{
    if(!await authPersistenceReady)throw new Error("세션 로그인 설정에 실패했습니다.");
    await ensureAppCheckToken();
    const name=document.getElementById("name").value.trim();
    const email=document.getElementById("email").value.trim();
    const existingOAuthUser=auth.currentUser&&auth.currentUser.email===email;
    const password=document.getElementById("password").value;
    const passwordConfirm=document.getElementById("password-confirm").value;
    if(!name)throw new Error("이름을 입력해 주세요.");
    if(!existingOAuthUser&&password!==passwordConfirm)throw new Error("비밀번호가 서로 일치하지 않습니다.");
    const user=existingOAuthUser?auth.currentUser:(await createUserWithEmailAndPassword(auth,email,password)).user;
    if(!user.emailVerified){
      try{
        await sendEmailVerification(user);
      }finally{
        await signOut(auth);
      }
      alert("인증 메일을 보냈습니다. 이메일 인증 후 다시 로그인해 주세요.");
      location.href=loginTarget;
      return;
    }
    await updateCurrentProfile({name},user);
    alert("회원 정보가 등록되었습니다.");
    location.href=loginTarget;
  }catch(err){
    alert("회원가입에 실패했습니다: "+err.message);
  }finally{
    btn.disabled=false;
  }
});
