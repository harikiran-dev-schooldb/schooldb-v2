export function StaffEmailVerification({email,status}:{schoolSlug:string;email:string;status:string}){
  return <section className="space-y-3 rounded-2xl border bg-card p-5">
    <h2 className="text-lg font-bold">Registered login email</h2>
    <p className="break-all text-sm">{email||"Not registered"}</p>
    <p className="text-sm text-muted-foreground">{status==="PENDING"?"Ready for email OTP login. Your first successful email sign-in confirms this address.":status==="VERIFIED"?"Email OTP is enabled.":status==="EXISTING"?"Existing email login remains available.":"Ask your school administrator to register your email."}</p>
  </section>;
}
