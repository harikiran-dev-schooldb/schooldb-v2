"use client";
import {createContext,useContext,useEffect,useId} from "react";
export type FormProtectionState={dirty:boolean;busy:boolean};
export const FormProtectionContext=createContext<((id:string,state:FormProtectionState|null)=>void)|null>(null);
/** In-memory flags only. Never persist form values, credentials or student data. */
export function useFormProtection(dirty:boolean,busy:boolean){
 const register=useContext(FormProtectionContext),id=useId();
 useEffect(()=>{register?.(id,{dirty,busy});return()=>register?.(id,null);},[register,id,dirty,busy]);
 useEffect(()=>{
  if(!dirty&&!busy)return;
  const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue="";};
  window.addEventListener("beforeunload",warn);
  return()=>window.removeEventListener("beforeunload",warn);
 },[dirty,busy]);
}
