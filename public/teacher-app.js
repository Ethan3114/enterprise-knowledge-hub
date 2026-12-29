"use strict";
/* 由 scripts/build_teacher_ui.py 从老师的单页原型生成，并接上 /api。 */
(function(){const s=document.createElement("link").relList;if(s&&s.supports&&s.supports("modulepreload"))return;for(const o of document.querySelectorAll('link[rel="modulepreload"]'))a(o);new MutationObserver(o=>{for(const c of o)if(c.type==="childList")for(const d of c.addedNodes)d.tagName==="LINK"&&d.rel==="modulepreload"&&a(d)}).observe(document,{childList:!0,subtree:!0});function i(o){const c={};return o.integrity&&(c.integrity=o.integrity),o.referrerPolicy&&(c.referrerPolicy=o.referrerPolicy),o.crossOrigin==="use-credentials"?c.credentials="include":o.crossOrigin==="anonymous"?c.credentials="omit":c.credentials="same-origin",c}function a(o){if(o.ep)return;o.ep=!0;const c=i(o);fetch(o.href,c)}})();function b0(e){return e&&e.__esModule&&Object.prototype.hasOwnProperty.call(e,"default")?e.default:e}var Uu={exports:{}},qi={},Xu={exports:{}},Me={};/**
 * @license React
 * react.production.min.js
 *
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */var qp;function rv(){if(qp)return Me;qp=1;var e=Symbol.for("react.element"),s=Symbol.for("react.portal"),i=Symbol.for("react.fragment"),a=Symbol.for("react.strict_mode"),o=Symbol.for("react.profiler"),c=Symbol.for("react.provider"),d=Symbol.for("react.context"),f=Symbol.for("react.forward_ref"),p=Symbol.for("react.suspense"),y=Symbol.for("react.memo"),g=Symbol.for("react.lazy"),m=Symbol.iterator;function x(_){return _===null||typeof _!="object"?null:(_=m&&_[m]||_["@@iterator"],typeof _=="function"?_:null)}var j={isMounted:function(){return!1},enqueueForceUpdate:function(){},enqueueReplaceState:function(){},enqueueSetState:function(){}},w=Object.assign,E={};function C(_,L,J){this.props=_,this.context=L,this.refs=E,this.updater=J||j}C.prototype.isReactComponent={},C.prototype.setState=function(_,L){if(typeof _!="object"&&typeof _!="function"&&_!=null)throw Error("setState(...): takes an object of state variables to update or a function which returns an object of state variables.");this.updater.enqueueSetState(this,_,L,"setState")},C.prototype.forceUpdate=function(_){this.updater.enqueueForceUpdate(this,_,"forceUpdate")};function b(){}b.prototype=C.prototype;function M(_,L,J){this.props=_,this.context=L,this.refs=E,this.updater=J||j}var S=M.prototype=new b;S.constructor=M,w(S,C.prototype),S.isPureReactComponent=!0;var z=Array.isArray,A=Object.prototype.hasOwnProperty,I={current:null},O={key:!0,ref:!0,__self:!0,__source:!0};function R(_,L,J){var ee,oe={},de=null,he=null;if(L!=null)for(ee in L.ref!==void 0&&(he=L.ref),L.key!==void 0&&(de=""+L.key),L)A.call(L,ee)&&!O.hasOwnProperty(ee)&&(oe[ee]=L[ee]);var Q=arguments.length-2;if(Q===1)oe.children=J;else if(1<Q){for(var ce=Array(Q),xe=0;xe<Q;xe++)ce[xe]=arguments[xe+2];oe.children=ce}if(_&&_.defaultProps)for(ee in Q=_.defaultProps,Q)oe[ee]===void 0&&(oe[ee]=Q[ee]);return{$$typeof:e,type:_,key:de,ref:he,props:oe,_owner:I.current}}function V(_,L){return{$$typeof:e,type:_.type,key:L,ref:_.ref,props:_.props,_owner:_._owner}}function te(_){return typeof _=="object"&&_!==null&&_.$$typeof===e}function G(_){var L={"=":"=0",":":"=2"};return"$"+_.replace(/[=:]/g,function(J){return L[J]})}var ne=/\/+/g;function Z(_,L){return typeof _=="object"&&_!==null&&_.key!=null?G(""+_.key):L.toString(36)}function P(_,L,J,ee,oe){var de=typeof _;(de==="undefined"||de==="boolean")&&(_=null);var he=!1;if(_===null)he=!0;else switch(de){case"string":case"number":he=!0;break;case"object":switch(_.$$typeof){case e:case s:he=!0}}if(he)return he=_,oe=oe(he),_=ee===""?"."+Z(he,0):ee,z(oe)?(J="",_!=null&&(J=_.replace(ne,"$&/")+"/"),P(oe,L,J,"",function(xe){return xe})):oe!=null&&(te(oe)&&(oe=V(oe,J+(!oe.key||he&&he.key===oe.key?"":(""+oe.key).replace(ne,"$&/")+"/")+_)),L.push(oe)),1;if(he=0,ee=ee===""?".":ee+":",z(_))for(var Q=0;Q<_.length;Q++){de=_[Q];var ce=ee+Z(de,Q);he+=P(de,L,J,ce,oe)}else if(ce=x(_),typeof ce=="function")for(_=ce.call(_),Q=0;!(de=_.next()).done;)de=de.value,ce=ee+Z(de,Q++),he+=P(de,L,J,ce,oe);else if(de==="object")throw L=String(_),Error("Objects are not valid as a React child (found: "+(L==="[object Object]"?"object with keys {"+Object.keys(_).join(", ")+"}":L)+"). If you meant to render a collection of children, use an array instead.");return he}function W(_,L,J){if(_==null)return _;var ee=[],oe=0;return P(_,ee,"","",function(de){return L.call(J,de,oe++)}),ee}function q(_){if(_._status===-1){var L=_._result;L=L(),L.then(function(J){(_._status===0||_._status===-1)&&(_._status=1,_._result=J)},function(J){(_._status===0||_._status===-1)&&(_._status=2,_._result=J)}),_._status===-1&&(_._status=0,_._result=L)}if(_._status===1)return _._result.default;throw _._result}var U={current:null},F={transition:null},D={ReactCurrentDispatcher:U,ReactCurrentBatchConfig:F,ReactCurrentOwner:I};function H(){throw Error("act(...) is not supported in production builds of React.")}return Me.Children={map:W,forEach:function(_,L,J){W(_,function(){L.apply(this,arguments)},J)},count:function(_){var L=0;return W(_,function(){L++}),L},toArray:function(_){return W(_,function(L){return L})||[]},only:function(_){if(!te(_))throw Error("React.Children.only expected to receive a single React element child.");return _}},Me.Component=C,Me.Fragment=i,Me.Profiler=o,Me.PureComponent=M,Me.StrictMode=a,Me.Suspense=p,Me.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED=D,Me.act=H,Me.cloneElement=function(_,L,J){if(_==null)throw Error("React.cloneElement(...): The argument must be a React element, but you passed "+_+".");var ee=w({},_.props),oe=_.key,de=_.ref,he=_._owner;if(L!=null){if(L.ref!==void 0&&(de=L.ref,he=I.current),L.key!==void 0&&(oe=""+L.key),_.type&&_.type.defaultProps)var Q=_.type.defaultProps;for(ce in L)A.call(L,ce)&&!O.hasOwnProperty(ce)&&(ee[ce]=L[ce]===void 0&&Q!==void 0?Q[ce]:L[ce])}var ce=arguments.length-2;if(ce===1)ee.children=J;else if(1<ce){Q=Array(ce);for(var xe=0;xe<ce;xe++)Q[xe]=arguments[xe+2];ee.children=Q}return{$$typeof:e,type:_.type,key:oe,ref:de,props:ee,_owner:he}},Me.createContext=function(_){return _={$$typeof:d,_currentValue:_,_currentValue2:_,_threadCount:0,Provider:null,Consumer:null,_defaultValue:null,_globalName:null},_.Provider={$$typeof:c,_context:_},_.Consumer=_},Me.createElement=R,Me.createFactory=function(_){var L=R.bind(null,_);return L.type=_,L},Me.createRef=function(){return{current:null}},Me.forwardRef=function(_){return{$$typeof:f,render:_}},Me.isValidElement=te,Me.lazy=function(_){return{$$typeof:g,_payload:{_status:-1,_result:_},_init:q}},Me.memo=function(_,L){return{$$typeof:y,type:_,compare:L===void 0?null:L}},Me.startTransition=function(_){var L=F.transition;F.transition={};try{_()}finally{F.transition=L}},Me.unstable_act=H,Me.useCallback=function(_,L){return U.current.useCallback(_,L)},Me.useContext=function(_){return U.current.useContext(_)},Me.useDebugValue=function(){},Me.useDeferredValue=function(_){return U.current.useDeferredValue(_)},Me.useEffect=function(_,L){return U.current.useEffect(_,L)},Me.useId=function(){return U.current.useId()},Me.useImperativeHandle=function(_,L,J){return U.current.useImperativeHandle(_,L,J)},Me.useInsertionEffect=function(_,L){return U.current.useInsertionEffect(_,L)},Me.useLayoutEffect=function(_,L){return U.current.useLayoutEffect(_,L)},Me.useMemo=function(_,L){return U.current.useMemo(_,L)},Me.useReducer=function(_,L,J){return U.current.useReducer(_,L,J)},Me.useRef=function(_){return U.current.useRef(_)},Me.useState=function(_){return U.current.useState(_)},Me.useSyncExternalStore=function(_,L,J){return U.current.useSyncExternalStore(_,L,J)},Me.useTransition=function(){return U.current.useTransition()},Me.version="18.3.1",Me}var Up;function pl(){return Up||(Up=1,Xu.exports=rv()),Xu.exports}/**
 * @license React
 * react-jsx-runtime.production.min.js
 *
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */var Xp;function sv(){if(Xp)return qi;Xp=1;var e=pl(),s=Symbol.for("react.element"),i=Symbol.for("react.fragment"),a=Object.prototype.hasOwnProperty,o=e.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED.ReactCurrentOwner,c={key:!0,ref:!0,__self:!0,__source:!0};function d(f,p,y){var g,m={},x=null,j=null;y!==void 0&&(x=""+y),p.key!==void 0&&(x=""+p.key),p.ref!==void 0&&(j=p.ref);for(g in p)a.call(p,g)&&!c.hasOwnProperty(g)&&(m[g]=p[g]);if(f&&f.defaultProps)for(g in p=f.defaultProps,p)m[g]===void 0&&(m[g]=p[g]);return{$$typeof:s,type:f,key:x,ref:j,props:m,_owner:o.current}}return qi.Fragment=i,qi.jsx=d,qi.jsxs=d,qi}var Yp;function iv(){return Yp||(Yp=1,Uu.exports=sv()),Uu.exports}var n=iv(),k=pl();const lv=b0(k);var qo={},Yu={exports:{}},_t={},Qu={exports:{}},Ku={};/**
 * @license React
 * scheduler.production.min.js
 *
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */var Qp;function ov(){return Qp||(Qp=1,(function(e){function s(F,D){var H=F.length;F.push(D);e:for(;0<H;){var _=H-1>>>1,L=F[_];if(0<o(L,D))F[_]=D,F[H]=L,H=_;else break e}}function i(F){return F.length===0?null:F[0]}function a(F){if(F.length===0)return null;var D=F[0],H=F.pop();if(H!==D){F[0]=H;e:for(var _=0,L=F.length,J=L>>>1;_<J;){var ee=2*(_+1)-1,oe=F[ee],de=ee+1,he=F[de];if(0>o(oe,H))de<L&&0>o(he,oe)?(F[_]=he,F[de]=H,_=de):(F[_]=oe,F[ee]=H,_=ee);else if(de<L&&0>o(he,H))F[_]=he,F[de]=H,_=de;else break e}}return D}function o(F,D){var H=F.sortIndex-D.sortIndex;return H!==0?H:F.id-D.id}if(typeof performance=="object"&&typeof performance.now=="function"){var c=performance;e.unstable_now=function(){return c.now()}}else{var d=Date,f=d.now();e.unstable_now=function(){return d.now()-f}}var p=[],y=[],g=1,m=null,x=3,j=!1,w=!1,E=!1,C=typeof setTimeout=="function"?setTimeout:null,b=typeof clearTimeout=="function"?clearTimeout:null,M=typeof setImmediate<"u"?setImmediate:null;typeof navigator<"u"&&navigator.scheduling!==void 0&&navigator.scheduling.isInputPending!==void 0&&navigator.scheduling.isInputPending.bind(navigator.scheduling);function S(F){for(var D=i(y);D!==null;){if(D.callback===null)a(y);else if(D.startTime<=F)a(y),D.sortIndex=D.expirationTime,s(p,D);else break;D=i(y)}}function z(F){if(E=!1,S(F),!w)if(i(p)!==null)w=!0,q(A);else{var D=i(y);D!==null&&U(z,D.startTime-F)}}function A(F,D){w=!1,E&&(E=!1,b(R),R=-1),j=!0;var H=x;try{for(S(D),m=i(p);m!==null&&(!(m.expirationTime>D)||F&&!G());){var _=m.callback;if(typeof _=="function"){m.callback=null,x=m.priorityLevel;var L=_(m.expirationTime<=D);D=e.unstable_now(),typeof L=="function"?m.callback=L:m===i(p)&&a(p),S(D)}else a(p);m=i(p)}if(m!==null)var J=!0;else{var ee=i(y);ee!==null&&U(z,ee.startTime-D),J=!1}return J}finally{m=null,x=H,j=!1}}var I=!1,O=null,R=-1,V=5,te=-1;function G(){return!(e.unstable_now()-te<V)}function ne(){if(O!==null){var F=e.unstable_now();te=F;var D=!0;try{D=O(!0,F)}finally{D?Z():(I=!1,O=null)}}else I=!1}var Z;if(typeof M=="function")Z=function(){M(ne)};else if(typeof MessageChannel<"u"){var P=new MessageChannel,W=P.port2;P.port1.onmessage=ne,Z=function(){W.postMessage(null)}}else Z=function(){C(ne,0)};function q(F){O=F,I||(I=!0,Z())}function U(F,D){R=C(function(){F(e.unstable_now())},D)}e.unstable_IdlePriority=5,e.unstable_ImmediatePriority=1,e.unstable_LowPriority=4,e.unstable_NormalPriority=3,e.unstable_Profiling=null,e.unstable_UserBlockingPriority=2,e.unstable_cancelCallback=function(F){F.callback=null},e.unstable_continueExecution=function(){w||j||(w=!0,q(A))},e.unstable_forceFrameRate=function(F){0>F||125<F?console.error("forceFrameRate takes a positive int between 0 and 125, forcing frame rates higher than 125 fps is not supported"):V=0<F?Math.floor(1e3/F):5},e.unstable_getCurrentPriorityLevel=function(){return x},e.unstable_getFirstCallbackNode=function(){return i(p)},e.unstable_next=function(F){switch(x){case 1:case 2:case 3:var D=3;break;default:D=x}var H=x;x=D;try{return F()}finally{x=H}},e.unstable_pauseExecution=function(){},e.unstable_requestPaint=function(){},e.unstable_runWithPriority=function(F,D){switch(F){case 1:case 2:case 3:case 4:case 5:break;default:F=3}var H=x;x=F;try{return D()}finally{x=H}},e.unstable_scheduleCallback=function(F,D,H){var _=e.unstable_now();switch(typeof H=="object"&&H!==null?(H=H.delay,H=typeof H=="number"&&0<H?_+H:_):H=_,F){case 1:var L=-1;break;case 2:L=250;break;case 5:L=1073741823;break;case 4:L=1e4;break;default:L=5e3}return L=H+L,F={id:g++,callback:D,priorityLevel:F,startTime:H,expirationTime:L,sortIndex:-1},H>_?(F.sortIndex=H,s(y,F),i(p)===null&&F===i(y)&&(E?(b(R),R=-1):E=!0,U(z,H-_))):(F.sortIndex=L,s(p,F),w||j||(w=!0,q(A))),F},e.unstable_shouldYield=G,e.unstable_wrapCallback=function(F){var D=x;return function(){var H=x;x=D;try{return F.apply(this,arguments)}finally{x=H}}}})(Ku)),Ku}var Kp;function av(){return Kp||(Kp=1,Qu.exports=ov()),Qu.exports}/**
 * @license React
 * react-dom.production.min.js
 *
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */var Gp;function cv(){if(Gp)return _t;Gp=1;var e=pl(),s=av();function i(t){for(var r="https://reactjs.org/docs/error-decoder.html?invariant="+t,l=1;l<arguments.length;l++)r+="&args[]="+encodeURIComponent(arguments[l]);return"Minified React error #"+t+"; visit "+r+" for the full message or use the non-minified dev environment for full errors and additional helpful warnings."}var a=new Set,o={};function c(t,r){d(t,r),d(t+"Capture",r)}function d(t,r){for(o[t]=r,t=0;t<r.length;t++)a.add(r[t])}var f=!(typeof window>"u"||typeof window.document>"u"||typeof window.document.createElement>"u"),p=Object.prototype.hasOwnProperty,y=/^[:A-Z_a-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u02FF\u0370-\u037D\u037F-\u1FFF\u200C-\u200D\u2070-\u218F\u2C00-\u2FEF\u3001-\uD7FF\uF900-\uFDCF\uFDF0-\uFFFD][:A-Z_a-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u02FF\u0370-\u037D\u037F-\u1FFF\u200C-\u200D\u2070-\u218F\u2C00-\u2FEF\u3001-\uD7FF\uF900-\uFDCF\uFDF0-\uFFFD\-.0-9\u00B7\u0300-\u036F\u203F-\u2040]*$/,g={},m={};function x(t){return p.call(m,t)?!0:p.call(g,t)?!1:y.test(t)?m[t]=!0:(g[t]=!0,!1)}function j(t,r,l,u){if(l!==null&&l.type===0)return!1;switch(typeof r){case"function":case"symbol":return!0;case"boolean":return u?!1:l!==null?!l.acceptsBooleans:(t=t.toLowerCase().slice(0,5),t!=="data-"&&t!=="aria-");default:return!1}}function w(t,r,l,u){if(r===null||typeof r>"u"||j(t,r,l,u))return!0;if(u)return!1;if(l!==null)switch(l.type){case 3:return!r;case 4:return r===!1;case 5:return isNaN(r);case 6:return isNaN(r)||1>r}return!1}function E(t,r,l,u,h,v,N){this.acceptsBooleans=r===2||r===3||r===4,this.attributeName=u,this.attributeNamespace=h,this.mustUseProperty=l,this.propertyName=t,this.type=r,this.sanitizeURL=v,this.removeEmptyString=N}var C={};"children dangerouslySetInnerHTML defaultValue defaultChecked innerHTML suppressContentEditableWarning suppressHydrationWarning style".split(" ").forEach(function(t){C[t]=new E(t,0,!1,t,null,!1,!1)}),[["acceptCharset","accept-charset"],["className","class"],["htmlFor","for"],["httpEquiv","http-equiv"]].forEach(function(t){var r=t[0];C[r]=new E(r,1,!1,t[1],null,!1,!1)}),["contentEditable","draggable","spellCheck","value"].forEach(function(t){C[t]=new E(t,2,!1,t.toLowerCase(),null,!1,!1)}),["autoReverse","externalResourcesRequired","focusable","preserveAlpha"].forEach(function(t){C[t]=new E(t,2,!1,t,null,!1,!1)}),"allowFullScreen async autoFocus autoPlay controls default defer disabled disablePictureInPicture disableRemotePlayback formNoValidate hidden loop noModule noValidate open playsInline readOnly required reversed scoped seamless itemScope".split(" ").forEach(function(t){C[t]=new E(t,3,!1,t.toLowerCase(),null,!1,!1)}),["checked","multiple","muted","selected"].forEach(function(t){C[t]=new E(t,3,!0,t,null,!1,!1)}),["capture","download"].forEach(function(t){C[t]=new E(t,4,!1,t,null,!1,!1)}),["cols","rows","size","span"].forEach(function(t){C[t]=new E(t,6,!1,t,null,!1,!1)}),["rowSpan","start"].forEach(function(t){C[t]=new E(t,5,!1,t.toLowerCase(),null,!1,!1)});var b=/[\-:]([a-z])/g;function M(t){return t[1].toUpperCase()}"accent-height alignment-baseline arabic-form baseline-shift cap-height clip-path clip-rule color-interpolation color-interpolation-filters color-profile color-rendering dominant-baseline enable-background fill-opacity fill-rule flood-color flood-opacity font-family font-size font-size-adjust font-stretch font-style font-variant font-weight glyph-name glyph-orientation-horizontal glyph-orientation-vertical horiz-adv-x horiz-origin-x image-rendering letter-spacing lighting-color marker-end marker-mid marker-start overline-position overline-thickness paint-order panose-1 pointer-events rendering-intent shape-rendering stop-color stop-opacity strikethrough-position strikethrough-thickness stroke-dasharray stroke-dashoffset stroke-linecap stroke-linejoin stroke-miterlimit stroke-opacity stroke-width text-anchor text-decoration text-rendering underline-position underline-thickness unicode-bidi unicode-range units-per-em v-alphabetic v-hanging v-ideographic v-mathematical vector-effect vert-adv-y vert-origin-x vert-origin-y word-spacing writing-mode xmlns:xlink x-height".split(" ").forEach(function(t){var r=t.replace(b,M);C[r]=new E(r,1,!1,t,null,!1,!1)}),"xlink:actuate xlink:arcrole xlink:role xlink:show xlink:title xlink:type".split(" ").forEach(function(t){var r=t.replace(b,M);C[r]=new E(r,1,!1,t,"http://www.w3.org/1999/xlink",!1,!1)}),["xml:base","xml:lang","xml:space"].forEach(function(t){var r=t.replace(b,M);C[r]=new E(r,1,!1,t,"http://www.w3.org/XML/1998/namespace",!1,!1)}),["tabIndex","crossOrigin"].forEach(function(t){C[t]=new E(t,1,!1,t.toLowerCase(),null,!1,!1)}),C.xlinkHref=new E("xlinkHref",1,!1,"xlink:href","http://www.w3.org/1999/xlink",!0,!1),["src","href","action","formAction"].forEach(function(t){C[t]=new E(t,1,!1,t.toLowerCase(),null,!0,!0)});function S(t,r,l,u){var h=C.hasOwnProperty(r)?C[r]:null;(h!==null?h.type!==0:u||!(2<r.length)||r[0]!=="o"&&r[0]!=="O"||r[1]!=="n"&&r[1]!=="N")&&(w(r,l,h,u)&&(l=null),u||h===null?x(r)&&(l===null?t.removeAttribute(r):t.setAttribute(r,""+l)):h.mustUseProperty?t[h.propertyName]=l===null?h.type===3?!1:"":l:(r=h.attributeName,u=h.attributeNamespace,l===null?t.removeAttribute(r):(h=h.type,l=h===3||h===4&&l===!0?"":""+l,u?t.setAttributeNS(u,r,l):t.setAttribute(r,l))))}var z=e.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED,A=Symbol.for("react.element"),I=Symbol.for("react.portal"),O=Symbol.for("react.fragment"),R=Symbol.for("react.strict_mode"),V=Symbol.for("react.profiler"),te=Symbol.for("react.provider"),G=Symbol.for("react.context"),ne=Symbol.for("react.forward_ref"),Z=Symbol.for("react.suspense"),P=Symbol.for("react.suspense_list"),W=Symbol.for("react.memo"),q=Symbol.for("react.lazy"),U=Symbol.for("react.offscreen"),F=Symbol.iterator;function D(t){return t===null||typeof t!="object"?null:(t=F&&t[F]||t["@@iterator"],typeof t=="function"?t:null)}var H=Object.assign,_;function L(t){if(_===void 0)try{throw Error()}catch(l){var r=l.stack.trim().match(/\n( *(at )?)/);_=r&&r[1]||""}return`
`+_+t}var J=!1;function ee(t,r){if(!t||J)return"";J=!0;var l=Error.prepareStackTrace;Error.prepareStackTrace=void 0;try{if(r)if(r=function(){throw Error()},Object.defineProperty(r.prototype,"props",{set:function(){throw Error()}}),typeof Reflect=="object"&&Reflect.construct){try{Reflect.construct(r,[])}catch(K){var u=K}Reflect.construct(t,[],r)}else{try{r.call()}catch(K){u=K}t.call(r.prototype)}else{try{throw Error()}catch(K){u=K}t()}}catch(K){if(K&&u&&typeof K.stack=="string"){for(var h=K.stack.split(`
`),v=u.stack.split(`
`),N=h.length-1,T=v.length-1;1<=N&&0<=T&&h[N]!==v[T];)T--;for(;1<=N&&0<=T;N--,T--)if(h[N]!==v[T]){if(N!==1||T!==1)do if(N--,T--,0>T||h[N]!==v[T]){var $=`
`+h[N].replace(" at new "," at ");return t.displayName&&$.includes("<anonymous>")&&($=$.replace("<anonymous>",t.displayName)),$}while(1<=N&&0<=T);break}}}finally{J=!1,Error.prepareStackTrace=l}return(t=t?t.displayName||t.name:"")?L(t):""}function oe(t){switch(t.tag){case 5:return L(t.type);case 16:return L("Lazy");case 13:return L("Suspense");case 19:return L("SuspenseList");case 0:case 2:case 15:return t=ee(t.type,!1),t;case 11:return t=ee(t.type.render,!1),t;case 1:return t=ee(t.type,!0),t;default:return""}}function de(t){if(t==null)return null;if(typeof t=="function")return t.displayName||t.name||null;if(typeof t=="string")return t;switch(t){case O:return"Fragment";case I:return"Portal";case V:return"Profiler";case R:return"StrictMode";case Z:return"Suspense";case P:return"SuspenseList"}if(typeof t=="object")switch(t.$$typeof){case G:return(t.displayName||"Context")+".Consumer";case te:return(t._context.displayName||"Context")+".Provider";case ne:var r=t.render;return t=t.displayName,t||(t=r.displayName||r.name||"",t=t!==""?"ForwardRef("+t+")":"ForwardRef"),t;case W:return r=t.displayName||null,r!==null?r:de(t.type)||"Memo";case q:r=t._payload,t=t._init;try{return de(t(r))}catch{}}return null}function he(t){var r=t.type;switch(t.tag){case 24:return"Cache";case 9:return(r.displayName||"Context")+".Consumer";case 10:return(r._context.displayName||"Context")+".Provider";case 18:return"DehydratedFragment";case 11:return t=r.render,t=t.displayName||t.name||"",r.displayName||(t!==""?"ForwardRef("+t+")":"ForwardRef");case 7:return"Fragment";case 5:return r;case 4:return"Portal";case 3:return"Root";case 6:return"Text";case 16:return de(r);case 8:return r===R?"StrictMode":"Mode";case 22:return"Offscreen";case 12:return"Profiler";case 21:return"Scope";case 13:return"Suspense";case 19:return"SuspenseList";case 25:return"TracingMarker";case 1:case 0:case 17:case 2:case 14:case 15:if(typeof r=="function")return r.displayName||r.name||null;if(typeof r=="string")return r}return null}function Q(t){switch(typeof t){case"boolean":case"number":case"string":case"undefined":return t;case"object":return t;default:return""}}function ce(t){var r=t.type;return(t=t.nodeName)&&t.toLowerCase()==="input"&&(r==="checkbox"||r==="radio")}function xe(t){var r=ce(t)?"checked":"value",l=Object.getOwnPropertyDescriptor(t.constructor.prototype,r),u=""+t[r];if(!t.hasOwnProperty(r)&&typeof l<"u"&&typeof l.get=="function"&&typeof l.set=="function"){var h=l.get,v=l.set;return Object.defineProperty(t,r,{configurable:!0,get:function(){return h.call(this)},set:function(N){u=""+N,v.call(this,N)}}),Object.defineProperty(t,r,{enumerable:l.enumerable}),{getValue:function(){return u},setValue:function(N){u=""+N},stopTracking:function(){t._valueTracker=null,delete t[r]}}}}function ke(t){t._valueTracker||(t._valueTracker=xe(t))}function je(t){if(!t)return!1;var r=t._valueTracker;if(!r)return!0;var l=r.getValue(),u="";return t&&(u=ce(t)?t.checked?"true":"false":t.value),t=u,t!==l?(r.setValue(t),!0):!1}function Ne(t){if(t=t||(typeof document<"u"?document:void 0),typeof t>"u")return null;try{return t.activeElement||t.body}catch{return t.body}}function Ce(t,r){var l=r.checked;return H({},r,{defaultChecked:void 0,defaultValue:void 0,value:void 0,checked:l??t._wrapperState.initialChecked})}function _e(t,r){var l=r.defaultValue==null?"":r.defaultValue,u=r.checked!=null?r.checked:r.defaultChecked;l=Q(r.value!=null?r.value:l),t._wrapperState={initialChecked:u,initialValue:l,controlled:r.type==="checkbox"||r.type==="radio"?r.checked!=null:r.value!=null}}function ze(t,r){r=r.checked,r!=null&&S(t,"checked",r,!1)}function $e(t,r){ze(t,r);var l=Q(r.value),u=r.type;if(l!=null)u==="number"?(l===0&&t.value===""||t.value!=l)&&(t.value=""+l):t.value!==""+l&&(t.value=""+l);else if(u==="submit"||u==="reset"){t.removeAttribute("value");return}r.hasOwnProperty("value")?wt(t,r.type,l):r.hasOwnProperty("defaultValue")&&wt(t,r.type,Q(r.defaultValue)),r.checked==null&&r.defaultChecked!=null&&(t.defaultChecked=!!r.defaultChecked)}function gt(t,r,l){if(r.hasOwnProperty("value")||r.hasOwnProperty("defaultValue")){var u=r.type;if(!(u!=="submit"&&u!=="reset"||r.value!==void 0&&r.value!==null))return;r=""+t._wrapperState.initialValue,l||r===t.value||(t.value=r),t.defaultValue=r}l=t.name,l!==""&&(t.name=""),t.defaultChecked=!!t._wrapperState.initialChecked,l!==""&&(t.name=l)}function wt(t,r,l){(r!=="number"||Ne(t.ownerDocument)!==t)&&(l==null?t.defaultValue=""+t._wrapperState.initialValue:t.defaultValue!==""+l&&(t.defaultValue=""+l))}var ut=Array.isArray;function dt(t,r,l,u){if(t=t.options,r){r={};for(var h=0;h<l.length;h++)r["$"+l[h]]=!0;for(l=0;l<t.length;l++)h=r.hasOwnProperty("$"+t[l].value),t[l].selected!==h&&(t[l].selected=h),h&&u&&(t[l].defaultSelected=!0)}else{for(l=""+Q(l),r=null,h=0;h<t.length;h++){if(t[h].value===l){t[h].selected=!0,u&&(t[h].defaultSelected=!0);return}r!==null||t[h].disabled||(r=t[h])}r!==null&&(r.selected=!0)}}function _n(t,r){if(r.dangerouslySetInnerHTML!=null)throw Error(i(91));return H({},r,{value:void 0,defaultValue:void 0,children:""+t._wrapperState.initialValue})}function gn(t,r){var l=r.value;if(l==null){if(l=r.children,r=r.defaultValue,l!=null){if(r!=null)throw Error(i(92));if(ut(l)){if(1<l.length)throw Error(i(93));l=l[0]}r=l}r==null&&(r=""),l=r}t._wrapperState={initialValue:Q(l)}}function yn(t,r){var l=Q(r.value),u=Q(r.defaultValue);l!=null&&(l=""+l,l!==t.value&&(t.value=l),r.defaultValue==null&&t.defaultValue!==l&&(t.defaultValue=l)),u!=null&&(t.defaultValue=""+u)}function kt(t){var r=t.textContent;r===t._wrapperState.initialValue&&r!==""&&r!==null&&(t.value=r)}function Ot(t){switch(t){case"svg":return"http://www.w3.org/2000/svg";case"math":return"http://www.w3.org/1998/Math/MathML";default:return"http://www.w3.org/1999/xhtml"}}function zt(t,r){return t==null||t==="http://www.w3.org/1999/xhtml"?Ot(r):t==="http://www.w3.org/2000/svg"&&r==="foreignObject"?"http://www.w3.org/1999/xhtml":t}var Bt,rs=(function(t){return typeof MSApp<"u"&&MSApp.execUnsafeLocalFunction?function(r,l,u,h){MSApp.execUnsafeLocalFunction(function(){return t(r,l,u,h)})}:t})(function(t,r){if(t.namespaceURI!=="http://www.w3.org/2000/svg"||"innerHTML"in t)t.innerHTML=r;else{for(Bt=Bt||document.createElement("div"),Bt.innerHTML="<svg>"+r.valueOf().toString()+"</svg>",r=Bt.firstChild;t.firstChild;)t.removeChild(t.firstChild);for(;r.firstChild;)t.appendChild(r.firstChild)}});function Mn(t,r){if(r){var l=t.firstChild;if(l&&l===t.lastChild&&l.nodeType===3){l.nodeValue=r;return}}t.textContent=r}var wr={animationIterationCount:!0,aspectRatio:!0,borderImageOutset:!0,borderImageSlice:!0,borderImageWidth:!0,boxFlex:!0,boxFlexGroup:!0,boxOrdinalGroup:!0,columnCount:!0,columns:!0,flex:!0,flexGrow:!0,flexPositive:!0,flexShrink:!0,flexNegative:!0,flexOrder:!0,gridArea:!0,gridRow:!0,gridRowEnd:!0,gridRowSpan:!0,gridRowStart:!0,gridColumn:!0,gridColumnEnd:!0,gridColumnSpan:!0,gridColumnStart:!0,fontWeight:!0,lineClamp:!0,lineHeight:!0,opacity:!0,order:!0,orphans:!0,tabSize:!0,widows:!0,zIndex:!0,zoom:!0,fillOpacity:!0,floodOpacity:!0,stopOpacity:!0,strokeDasharray:!0,strokeDashoffset:!0,strokeMiterlimit:!0,strokeOpacity:!0,strokeWidth:!0},ec=["Webkit","ms","Moz","O"];Object.keys(wr).forEach(function(t){ec.forEach(function(r){r=r+t.charAt(0).toUpperCase()+t.substring(1),wr[r]=wr[t]})});function El(t,r,l){return r==null||typeof r=="boolean"||r===""?"":l||typeof r!="number"||r===0||wr.hasOwnProperty(t)&&wr[t]?(""+r).trim():r+"px"}function _l(t,r){t=t.style;for(var l in r)if(r.hasOwnProperty(l)){var u=l.indexOf("--")===0,h=El(l,r[l],u);l==="float"&&(l="cssFloat"),u?t.setProperty(l,h):t[l]=h}}var tc=H({menuitem:!0},{area:!0,base:!0,br:!0,col:!0,embed:!0,hr:!0,img:!0,input:!0,keygen:!0,link:!0,meta:!0,param:!0,source:!0,track:!0,wbr:!0});function ni(t,r){if(r){if(tc[t]&&(r.children!=null||r.dangerouslySetInnerHTML!=null))throw Error(i(137,t));if(r.dangerouslySetInnerHTML!=null){if(r.children!=null)throw Error(i(60));if(typeof r.dangerouslySetInnerHTML!="object"||!("__html"in r.dangerouslySetInnerHTML))throw Error(i(61))}if(r.style!=null&&typeof r.style!="object")throw Error(i(62))}}function ri(t,r){if(t.indexOf("-")===-1)return typeof r.is=="string";switch(t){case"annotation-xml":case"color-profile":case"font-face":case"font-face-src":case"font-face-uri":case"font-face-format":case"font-face-name":case"missing-glyph":return!1;default:return!0}}var si=null;function ii(t){return t=t.target||t.srcElement||window,t.correspondingUseElement&&(t=t.correspondingUseElement),t.nodeType===3?t.parentNode:t}var li=null,Qn=null,Kn=null;function Ml(t){if(t=zi(t)){if(typeof li!="function")throw Error(i(280));var r=t.stateNode;r&&(r=io(r),li(t.stateNode,t.type,r))}}function zl(t){Qn?Kn?Kn.push(t):Kn=[t]:Qn=t}function Pl(){if(Qn){var t=Qn,r=Kn;if(Kn=Qn=null,Ml(t),r)for(t=0;t<r.length;t++)Ml(r[t])}}function Rl(t,r){return t(r)}function Tl(){}var oi=!1;function Ll(t,r,l){if(oi)return t(r,l);oi=!0;try{return Rl(t,r,l)}finally{oi=!1,(Qn!==null||Kn!==null)&&(Tl(),Pl())}}function kr(t,r){var l=t.stateNode;if(l===null)return null;var u=io(l);if(u===null)return null;l=u[r];e:switch(r){case"onClick":case"onClickCapture":case"onDoubleClick":case"onDoubleClickCapture":case"onMouseDown":case"onMouseDownCapture":case"onMouseMove":case"onMouseMoveCapture":case"onMouseUp":case"onMouseUpCapture":case"onMouseEnter":(u=!u.disabled)||(t=t.type,u=!(t==="button"||t==="input"||t==="select"||t==="textarea")),t=!u;break e;default:t=!1}if(t)return null;if(l&&typeof l!="function")throw Error(i(231,r,typeof l));return l}var ai=!1;if(f)try{var Nr={};Object.defineProperty(Nr,"passive",{get:function(){ai=!0}}),window.addEventListener("test",Nr,Nr),window.removeEventListener("test",Nr,Nr)}catch{ai=!1}function nc(t,r,l,u,h,v,N,T,$){var K=Array.prototype.slice.call(arguments,3);try{r.apply(l,K)}catch(ie){this.onError(ie)}}var Sr=!1,ss=null,is=!1,ci=null,rc={onError:function(t){Sr=!0,ss=t}};function sc(t,r,l,u,h,v,N,T,$){Sr=!1,ss=null,nc.apply(rc,arguments)}function ic(t,r,l,u,h,v,N,T,$){if(sc.apply(this,arguments),Sr){if(Sr){var K=ss;Sr=!1,ss=null}else throw Error(i(198));is||(is=!0,ci=K)}}function vn(t){var r=t,l=t;if(t.alternate)for(;r.return;)r=r.return;else{t=r;do r=t,(r.flags&4098)!==0&&(l=r.return),t=r.return;while(t)}return r.tag===3?l:null}function ui(t){if(t.tag===13){var r=t.memoizedState;if(r===null&&(t=t.alternate,t!==null&&(r=t.memoizedState)),r!==null)return r.dehydrated}return null}function di(t){if(vn(t)!==t)throw Error(i(188))}function lc(t){var r=t.alternate;if(!r){if(r=vn(t),r===null)throw Error(i(188));return r!==t?null:t}for(var l=t,u=r;;){var h=l.return;if(h===null)break;var v=h.alternate;if(v===null){if(u=h.return,u!==null){l=u;continue}break}if(h.child===v.child){for(v=h.child;v;){if(v===l)return di(h),t;if(v===u)return di(h),r;v=v.sibling}throw Error(i(188))}if(l.return!==u.return)l=h,u=v;else{for(var N=!1,T=h.child;T;){if(T===l){N=!0,l=h,u=v;break}if(T===u){N=!0,u=h,l=v;break}T=T.sibling}if(!N){for(T=v.child;T;){if(T===l){N=!0,l=v,u=h;break}if(T===u){N=!0,u=v,l=h;break}T=T.sibling}if(!N)throw Error(i(189))}}if(l.alternate!==u)throw Error(i(190))}if(l.tag!==3)throw Error(i(188));return l.stateNode.current===l?t:r}function Al(t){return t=lc(t),t!==null?Il(t):null}function Il(t){if(t.tag===5||t.tag===6)return t;for(t=t.child;t!==null;){var r=Il(t);if(r!==null)return r;t=t.sibling}return null}var $l=s.unstable_scheduleCallback,Dl=s.unstable_cancelCallback,oc=s.unstable_shouldYield,Fl=s.unstable_requestPaint,Ue=s.unstable_now,ac=s.unstable_getCurrentPriorityLevel,fi=s.unstable_ImmediatePriority,Hl=s.unstable_UserBlockingPriority,ls=s.unstable_NormalPriority,cc=s.unstable_LowPriority,Ol=s.unstable_IdlePriority,os=null,Pt=null;function uc(t){if(Pt&&typeof Pt.onCommitFiberRoot=="function")try{Pt.onCommitFiberRoot(os,t,void 0,(t.current.flags&128)===128)}catch{}}var Rt=Math.clz32?Math.clz32:hc,dc=Math.log,fc=Math.LN2;function hc(t){return t>>>=0,t===0?32:31-(dc(t)/fc|0)|0}var as=64,cs=4194304;function br(t){switch(t&-t){case 1:return 1;case 2:return 2;case 4:return 4;case 8:return 8;case 16:return 16;case 32:return 32;case 64:case 128:case 256:case 512:case 1024:case 2048:case 4096:case 8192:case 16384:case 32768:case 65536:case 131072:case 262144:case 524288:case 1048576:case 2097152:return t&4194240;case 4194304:case 8388608:case 16777216:case 33554432:case 67108864:return t&130023424;case 134217728:return 134217728;case 268435456:return 268435456;case 536870912:return 536870912;case 1073741824:return 1073741824;default:return t}}function zn(t,r){var l=t.pendingLanes;if(l===0)return 0;var u=0,h=t.suspendedLanes,v=t.pingedLanes,N=l&268435455;if(N!==0){var T=N&~h;T!==0?u=br(T):(v&=N,v!==0&&(u=br(v)))}else N=l&~h,N!==0?u=br(N):v!==0&&(u=br(v));if(u===0)return 0;if(r!==0&&r!==u&&(r&h)===0&&(h=u&-u,v=r&-r,h>=v||h===16&&(v&4194240)!==0))return r;if((u&4)!==0&&(u|=l&16),r=t.entangledLanes,r!==0)for(t=t.entanglements,r&=u;0<r;)l=31-Rt(r),h=1<<l,u|=t[l],r&=~h;return u}function pc(t,r){switch(t){case 1:case 2:case 4:return r+250;case 8:case 16:case 32:case 64:case 128:case 256:case 512:case 1024:case 2048:case 4096:case 8192:case 16384:case 32768:case 65536:case 131072:case 262144:case 524288:case 1048576:case 2097152:return r+5e3;case 4194304:case 8388608:case 16777216:case 33554432:case 67108864:return-1;case 134217728:case 268435456:case 536870912:case 1073741824:return-1;default:return-1}}function Bl(t,r){for(var l=t.suspendedLanes,u=t.pingedLanes,h=t.expirationTimes,v=t.pendingLanes;0<v;){var N=31-Rt(v),T=1<<N,$=h[N];$===-1?((T&l)===0||(T&u)!==0)&&(h[N]=pc(T,r)):$<=r&&(t.expiredLanes|=T),v&=~T}}function hi(t){return t=t.pendingLanes&-1073741825,t!==0?t:t&1073741824?1073741824:0}function Vl(){var t=as;return as<<=1,(as&4194240)===0&&(as=64),t}function Cr(t){for(var r=[],l=0;31>l;l++)r.push(t);return r}function Er(t,r,l){t.pendingLanes|=r,r!==536870912&&(t.suspendedLanes=0,t.pingedLanes=0),t=t.eventTimes,r=31-Rt(r),t[r]=l}function mc(t,r){var l=t.pendingLanes&~r;t.pendingLanes=r,t.suspendedLanes=0,t.pingedLanes=0,t.expiredLanes&=r,t.mutableReadLanes&=r,t.entangledLanes&=r,r=t.entanglements;var u=t.eventTimes;for(t=t.expirationTimes;0<l;){var h=31-Rt(l),v=1<<h;r[h]=0,u[h]=-1,t[h]=-1,l&=~v}}function us(t,r){var l=t.entangledLanes|=r;for(t=t.entanglements;l;){var u=31-Rt(l),h=1<<u;h&r|t[u]&r&&(t[u]|=r),l&=~h}}var Fe=0;function Nf(t){return t&=-t,1<t?4<t?(t&268435455)!==0?16:536870912:4:1}var Sf,xc,bf,Cf,Ef,gc=!1,Wl=[],Gn=null,Zn=null,Jn=null,pi=new Map,mi=new Map,er=[],b1="mousedown mouseup touchcancel touchend touchstart auxclick dblclick pointercancel pointerdown pointerup dragend dragstart drop compositionend compositionstart keydown keypress keyup input textInput copy cut paste click change contextmenu reset submit".split(" ");function _f(t,r){switch(t){case"focusin":case"focusout":Gn=null;break;case"dragenter":case"dragleave":Zn=null;break;case"mouseover":case"mouseout":Jn=null;break;case"pointerover":case"pointerout":pi.delete(r.pointerId);break;case"gotpointercapture":case"lostpointercapture":mi.delete(r.pointerId)}}function xi(t,r,l,u,h,v){return t===null||t.nativeEvent!==v?(t={blockedOn:r,domEventName:l,eventSystemFlags:u,nativeEvent:v,targetContainers:[h]},r!==null&&(r=zi(r),r!==null&&xc(r)),t):(t.eventSystemFlags|=u,r=t.targetContainers,h!==null&&r.indexOf(h)===-1&&r.push(h),t)}function C1(t,r,l,u,h){switch(r){case"focusin":return Gn=xi(Gn,t,r,l,u,h),!0;case"dragenter":return Zn=xi(Zn,t,r,l,u,h),!0;case"mouseover":return Jn=xi(Jn,t,r,l,u,h),!0;case"pointerover":var v=h.pointerId;return pi.set(v,xi(pi.get(v)||null,t,r,l,u,h)),!0;case"gotpointercapture":return v=h.pointerId,mi.set(v,xi(mi.get(v)||null,t,r,l,u,h)),!0}return!1}function Mf(t){var r=_r(t.target);if(r!==null){var l=vn(r);if(l!==null){if(r=l.tag,r===13){if(r=ui(l),r!==null){t.blockedOn=r,Ef(t.priority,function(){bf(l)});return}}else if(r===3&&l.stateNode.current.memoizedState.isDehydrated){t.blockedOn=l.tag===3?l.stateNode.containerInfo:null;return}}}t.blockedOn=null}function ql(t){if(t.blockedOn!==null)return!1;for(var r=t.targetContainers;0<r.length;){var l=vc(t.domEventName,t.eventSystemFlags,r[0],t.nativeEvent);if(l===null){l=t.nativeEvent;var u=new l.constructor(l.type,l);si=u,l.target.dispatchEvent(u),si=null}else return r=zi(l),r!==null&&xc(r),t.blockedOn=l,!1;r.shift()}return!0}function zf(t,r,l){ql(t)&&l.delete(r)}function E1(){gc=!1,Gn!==null&&ql(Gn)&&(Gn=null),Zn!==null&&ql(Zn)&&(Zn=null),Jn!==null&&ql(Jn)&&(Jn=null),pi.forEach(zf),mi.forEach(zf)}function gi(t,r){t.blockedOn===r&&(t.blockedOn=null,gc||(gc=!0,s.unstable_scheduleCallback(s.unstable_NormalPriority,E1)))}function yi(t){function r(h){return gi(h,t)}if(0<Wl.length){gi(Wl[0],t);for(var l=1;l<Wl.length;l++){var u=Wl[l];u.blockedOn===t&&(u.blockedOn=null)}}for(Gn!==null&&gi(Gn,t),Zn!==null&&gi(Zn,t),Jn!==null&&gi(Jn,t),pi.forEach(r),mi.forEach(r),l=0;l<er.length;l++)u=er[l],u.blockedOn===t&&(u.blockedOn=null);for(;0<er.length&&(l=er[0],l.blockedOn===null);)Mf(l),l.blockedOn===null&&er.shift()}var ds=z.ReactCurrentBatchConfig,Ul=!0;function _1(t,r,l,u){var h=Fe,v=ds.transition;ds.transition=null;try{Fe=1,yc(t,r,l,u)}finally{Fe=h,ds.transition=v}}function M1(t,r,l,u){var h=Fe,v=ds.transition;ds.transition=null;try{Fe=4,yc(t,r,l,u)}finally{Fe=h,ds.transition=v}}function yc(t,r,l,u){if(Ul){var h=vc(t,r,l,u);if(h===null)Ic(t,r,u,Xl,l),_f(t,u);else if(C1(h,t,r,l,u))u.stopPropagation();else if(_f(t,u),r&4&&-1<b1.indexOf(t)){for(;h!==null;){var v=zi(h);if(v!==null&&Sf(v),v=vc(t,r,l,u),v===null&&Ic(t,r,u,Xl,l),v===h)break;h=v}h!==null&&u.stopPropagation()}else Ic(t,r,u,null,l)}}var Xl=null;function vc(t,r,l,u){if(Xl=null,t=ii(u),t=_r(t),t!==null)if(r=vn(t),r===null)t=null;else if(l=r.tag,l===13){if(t=ui(r),t!==null)return t;t=null}else if(l===3){if(r.stateNode.current.memoizedState.isDehydrated)return r.tag===3?r.stateNode.containerInfo:null;t=null}else r!==t&&(t=null);return Xl=t,null}function Pf(t){switch(t){case"cancel":case"click":case"close":case"contextmenu":case"copy":case"cut":case"auxclick":case"dblclick":case"dragend":case"dragstart":case"drop":case"focusin":case"focusout":case"input":case"invalid":case"keydown":case"keypress":case"keyup":case"mousedown":case"mouseup":case"paste":case"pause":case"play":case"pointercancel":case"pointerdown":case"pointerup":case"ratechange":case"reset":case"resize":case"seeked":case"submit":case"touchcancel":case"touchend":case"touchstart":case"volumechange":case"change":case"selectionchange":case"textInput":case"compositionstart":case"compositionend":case"compositionupdate":case"beforeblur":case"afterblur":case"beforeinput":case"blur":case"fullscreenchange":case"focus":case"hashchange":case"popstate":case"select":case"selectstart":return 1;case"drag":case"dragenter":case"dragexit":case"dragleave":case"dragover":case"mousemove":case"mouseout":case"mouseover":case"pointermove":case"pointerout":case"pointerover":case"scroll":case"toggle":case"touchmove":case"wheel":case"mouseenter":case"mouseleave":case"pointerenter":case"pointerleave":return 4;case"message":switch(ac()){case fi:return 1;case Hl:return 4;case ls:case cc:return 16;case Ol:return 536870912;default:return 16}default:return 16}}var tr=null,jc=null,Yl=null;function Rf(){if(Yl)return Yl;var t,r=jc,l=r.length,u,h="value"in tr?tr.value:tr.textContent,v=h.length;for(t=0;t<l&&r[t]===h[t];t++);var N=l-t;for(u=1;u<=N&&r[l-u]===h[v-u];u++);return Yl=h.slice(t,1<u?1-u:void 0)}function Ql(t){var r=t.keyCode;return"charCode"in t?(t=t.charCode,t===0&&r===13&&(t=13)):t=r,t===10&&(t=13),32<=t||t===13?t:0}function Kl(){return!0}function Tf(){return!1}function Tt(t){function r(l,u,h,v,N){this._reactName=l,this._targetInst=h,this.type=u,this.nativeEvent=v,this.target=N,this.currentTarget=null;for(var T in t)t.hasOwnProperty(T)&&(l=t[T],this[T]=l?l(v):v[T]);return this.isDefaultPrevented=(v.defaultPrevented!=null?v.defaultPrevented:v.returnValue===!1)?Kl:Tf,this.isPropagationStopped=Tf,this}return H(r.prototype,{preventDefault:function(){this.defaultPrevented=!0;var l=this.nativeEvent;l&&(l.preventDefault?l.preventDefault():typeof l.returnValue!="unknown"&&(l.returnValue=!1),this.isDefaultPrevented=Kl)},stopPropagation:function(){var l=this.nativeEvent;l&&(l.stopPropagation?l.stopPropagation():typeof l.cancelBubble!="unknown"&&(l.cancelBubble=!0),this.isPropagationStopped=Kl)},persist:function(){},isPersistent:Kl}),r}var fs={eventPhase:0,bubbles:0,cancelable:0,timeStamp:function(t){return t.timeStamp||Date.now()},defaultPrevented:0,isTrusted:0},wc=Tt(fs),vi=H({},fs,{view:0,detail:0}),z1=Tt(vi),kc,Nc,ji,Gl=H({},vi,{screenX:0,screenY:0,clientX:0,clientY:0,pageX:0,pageY:0,ctrlKey:0,shiftKey:0,altKey:0,metaKey:0,getModifierState:bc,button:0,buttons:0,relatedTarget:function(t){return t.relatedTarget===void 0?t.fromElement===t.srcElement?t.toElement:t.fromElement:t.relatedTarget},movementX:function(t){return"movementX"in t?t.movementX:(t!==ji&&(ji&&t.type==="mousemove"?(kc=t.screenX-ji.screenX,Nc=t.screenY-ji.screenY):Nc=kc=0,ji=t),kc)},movementY:function(t){return"movementY"in t?t.movementY:Nc}}),Lf=Tt(Gl),P1=H({},Gl,{dataTransfer:0}),R1=Tt(P1),T1=H({},vi,{relatedTarget:0}),Sc=Tt(T1),L1=H({},fs,{animationName:0,elapsedTime:0,pseudoElement:0}),A1=Tt(L1),I1=H({},fs,{clipboardData:function(t){return"clipboardData"in t?t.clipboardData:window.clipboardData}}),$1=Tt(I1),D1=H({},fs,{data:0}),Af=Tt(D1),F1={Esc:"Escape",Spacebar:" ",Left:"ArrowLeft",Up:"ArrowUp",Right:"ArrowRight",Down:"ArrowDown",Del:"Delete",Win:"OS",Menu:"ContextMenu",Apps:"ContextMenu",Scroll:"ScrollLock",MozPrintableKey:"Unidentified"},H1={8:"Backspace",9:"Tab",12:"Clear",13:"Enter",16:"Shift",17:"Control",18:"Alt",19:"Pause",20:"CapsLock",27:"Escape",32:" ",33:"PageUp",34:"PageDown",35:"End",36:"Home",37:"ArrowLeft",38:"ArrowUp",39:"ArrowRight",40:"ArrowDown",45:"Insert",46:"Delete",112:"F1",113:"F2",114:"F3",115:"F4",116:"F5",117:"F6",118:"F7",119:"F8",120:"F9",121:"F10",122:"F11",123:"F12",144:"NumLock",145:"ScrollLock",224:"Meta"},O1={Alt:"altKey",Control:"ctrlKey",Meta:"metaKey",Shift:"shiftKey"};function B1(t){var r=this.nativeEvent;return r.getModifierState?r.getModifierState(t):(t=O1[t])?!!r[t]:!1}function bc(){return B1}var V1=H({},vi,{key:function(t){if(t.key){var r=F1[t.key]||t.key;if(r!=="Unidentified")return r}return t.type==="keypress"?(t=Ql(t),t===13?"Enter":String.fromCharCode(t)):t.type==="keydown"||t.type==="keyup"?H1[t.keyCode]||"Unidentified":""},code:0,location:0,ctrlKey:0,shiftKey:0,altKey:0,metaKey:0,repeat:0,locale:0,getModifierState:bc,charCode:function(t){return t.type==="keypress"?Ql(t):0},keyCode:function(t){return t.type==="keydown"||t.type==="keyup"?t.keyCode:0},which:function(t){return t.type==="keypress"?Ql(t):t.type==="keydown"||t.type==="keyup"?t.keyCode:0}}),W1=Tt(V1),q1=H({},Gl,{pointerId:0,width:0,height:0,pressure:0,tangentialPressure:0,tiltX:0,tiltY:0,twist:0,pointerType:0,isPrimary:0}),If=Tt(q1),U1=H({},vi,{touches:0,targetTouches:0,changedTouches:0,altKey:0,metaKey:0,ctrlKey:0,shiftKey:0,getModifierState:bc}),X1=Tt(U1),Y1=H({},fs,{propertyName:0,elapsedTime:0,pseudoElement:0}),Q1=Tt(Y1),K1=H({},Gl,{deltaX:function(t){return"deltaX"in t?t.deltaX:"wheelDeltaX"in t?-t.wheelDeltaX:0},deltaY:function(t){return"deltaY"in t?t.deltaY:"wheelDeltaY"in t?-t.wheelDeltaY:"wheelDelta"in t?-t.wheelDelta:0},deltaZ:0,deltaMode:0}),G1=Tt(K1),Z1=[9,13,27,32],Cc=f&&"CompositionEvent"in window,wi=null;f&&"documentMode"in document&&(wi=document.documentMode);var J1=f&&"TextEvent"in window&&!wi,$f=f&&(!Cc||wi&&8<wi&&11>=wi),Df=" ",Ff=!1;function Hf(t,r){switch(t){case"keyup":return Z1.indexOf(r.keyCode)!==-1;case"keydown":return r.keyCode!==229;case"keypress":case"mousedown":case"focusout":return!0;default:return!1}}function Of(t){return t=t.detail,typeof t=="object"&&"data"in t?t.data:null}var hs=!1;function ey(t,r){switch(t){case"compositionend":return Of(r);case"keypress":return r.which!==32?null:(Ff=!0,Df);case"textInput":return t=r.data,t===Df&&Ff?null:t;default:return null}}function ty(t,r){if(hs)return t==="compositionend"||!Cc&&Hf(t,r)?(t=Rf(),Yl=jc=tr=null,hs=!1,t):null;switch(t){case"paste":return null;case"keypress":if(!(r.ctrlKey||r.altKey||r.metaKey)||r.ctrlKey&&r.altKey){if(r.char&&1<r.char.length)return r.char;if(r.which)return String.fromCharCode(r.which)}return null;case"compositionend":return $f&&r.locale!=="ko"?null:r.data;default:return null}}var ny={color:!0,date:!0,datetime:!0,"datetime-local":!0,email:!0,month:!0,number:!0,password:!0,range:!0,search:!0,tel:!0,text:!0,time:!0,url:!0,week:!0};function Bf(t){var r=t&&t.nodeName&&t.nodeName.toLowerCase();return r==="input"?!!ny[t.type]:r==="textarea"}function Vf(t,r,l,u){zl(u),r=no(r,"onChange"),0<r.length&&(l=new wc("onChange","change",null,l,u),t.push({event:l,listeners:r}))}var ki=null,Ni=null;function ry(t){oh(t,0)}function Zl(t){var r=ys(t);if(je(r))return t}function sy(t,r){if(t==="change")return r}var Wf=!1;if(f){var Ec;if(f){var _c="oninput"in document;if(!_c){var qf=document.createElement("div");qf.setAttribute("oninput","return;"),_c=typeof qf.oninput=="function"}Ec=_c}else Ec=!1;Wf=Ec&&(!document.documentMode||9<document.documentMode)}function Uf(){ki&&(ki.detachEvent("onpropertychange",Xf),Ni=ki=null)}function Xf(t){if(t.propertyName==="value"&&Zl(Ni)){var r=[];Vf(r,Ni,t,ii(t)),Ll(ry,r)}}function iy(t,r,l){t==="focusin"?(Uf(),ki=r,Ni=l,ki.attachEvent("onpropertychange",Xf)):t==="focusout"&&Uf()}function ly(t){if(t==="selectionchange"||t==="keyup"||t==="keydown")return Zl(Ni)}function oy(t,r){if(t==="click")return Zl(r)}function ay(t,r){if(t==="input"||t==="change")return Zl(r)}function cy(t,r){return t===r&&(t!==0||1/t===1/r)||t!==t&&r!==r}var Jt=typeof Object.is=="function"?Object.is:cy;function Si(t,r){if(Jt(t,r))return!0;if(typeof t!="object"||t===null||typeof r!="object"||r===null)return!1;var l=Object.keys(t),u=Object.keys(r);if(l.length!==u.length)return!1;for(u=0;u<l.length;u++){var h=l[u];if(!p.call(r,h)||!Jt(t[h],r[h]))return!1}return!0}function Yf(t){for(;t&&t.firstChild;)t=t.firstChild;return t}function Qf(t,r){var l=Yf(t);t=0;for(var u;l;){if(l.nodeType===3){if(u=t+l.textContent.length,t<=r&&u>=r)return{node:l,offset:r-t};t=u}e:{for(;l;){if(l.nextSibling){l=l.nextSibling;break e}l=l.parentNode}l=void 0}l=Yf(l)}}function Kf(t,r){return t&&r?t===r?!0:t&&t.nodeType===3?!1:r&&r.nodeType===3?Kf(t,r.parentNode):"contains"in t?t.contains(r):t.compareDocumentPosition?!!(t.compareDocumentPosition(r)&16):!1:!1}function Gf(){for(var t=window,r=Ne();r instanceof t.HTMLIFrameElement;){try{var l=typeof r.contentWindow.location.href=="string"}catch{l=!1}if(l)t=r.contentWindow;else break;r=Ne(t.document)}return r}function Mc(t){var r=t&&t.nodeName&&t.nodeName.toLowerCase();return r&&(r==="input"&&(t.type==="text"||t.type==="search"||t.type==="tel"||t.type==="url"||t.type==="password")||r==="textarea"||t.contentEditable==="true")}function uy(t){var r=Gf(),l=t.focusedElem,u=t.selectionRange;if(r!==l&&l&&l.ownerDocument&&Kf(l.ownerDocument.documentElement,l)){if(u!==null&&Mc(l)){if(r=u.start,t=u.end,t===void 0&&(t=r),"selectionStart"in l)l.selectionStart=r,l.selectionEnd=Math.min(t,l.value.length);else if(t=(r=l.ownerDocument||document)&&r.defaultView||window,t.getSelection){t=t.getSelection();var h=l.textContent.length,v=Math.min(u.start,h);u=u.end===void 0?v:Math.min(u.end,h),!t.extend&&v>u&&(h=u,u=v,v=h),h=Qf(l,v);var N=Qf(l,u);h&&N&&(t.rangeCount!==1||t.anchorNode!==h.node||t.anchorOffset!==h.offset||t.focusNode!==N.node||t.focusOffset!==N.offset)&&(r=r.createRange(),r.setStart(h.node,h.offset),t.removeAllRanges(),v>u?(t.addRange(r),t.extend(N.node,N.offset)):(r.setEnd(N.node,N.offset),t.addRange(r)))}}for(r=[],t=l;t=t.parentNode;)t.nodeType===1&&r.push({element:t,left:t.scrollLeft,top:t.scrollTop});for(typeof l.focus=="function"&&l.focus(),l=0;l<r.length;l++)t=r[l],t.element.scrollLeft=t.left,t.element.scrollTop=t.top}}var dy=f&&"documentMode"in document&&11>=document.documentMode,ps=null,zc=null,bi=null,Pc=!1;function Zf(t,r,l){var u=l.window===l?l.document:l.nodeType===9?l:l.ownerDocument;Pc||ps==null||ps!==Ne(u)||(u=ps,"selectionStart"in u&&Mc(u)?u={start:u.selectionStart,end:u.selectionEnd}:(u=(u.ownerDocument&&u.ownerDocument.defaultView||window).getSelection(),u={anchorNode:u.anchorNode,anchorOffset:u.anchorOffset,focusNode:u.focusNode,focusOffset:u.focusOffset}),bi&&Si(bi,u)||(bi=u,u=no(zc,"onSelect"),0<u.length&&(r=new wc("onSelect","select",null,r,l),t.push({event:r,listeners:u}),r.target=ps)))}function Jl(t,r){var l={};return l[t.toLowerCase()]=r.toLowerCase(),l["Webkit"+t]="webkit"+r,l["Moz"+t]="moz"+r,l}var ms={animationend:Jl("Animation","AnimationEnd"),animationiteration:Jl("Animation","AnimationIteration"),animationstart:Jl("Animation","AnimationStart"),transitionend:Jl("Transition","TransitionEnd")},Rc={},Jf={};f&&(Jf=document.createElement("div").style,"AnimationEvent"in window||(delete ms.animationend.animation,delete ms.animationiteration.animation,delete ms.animationstart.animation),"TransitionEvent"in window||delete ms.transitionend.transition);function eo(t){if(Rc[t])return Rc[t];if(!ms[t])return t;var r=ms[t],l;for(l in r)if(r.hasOwnProperty(l)&&l in Jf)return Rc[t]=r[l];return t}var eh=eo("animationend"),th=eo("animationiteration"),nh=eo("animationstart"),rh=eo("transitionend"),sh=new Map,ih="abort auxClick cancel canPlay canPlayThrough click close contextMenu copy cut drag dragEnd dragEnter dragExit dragLeave dragOver dragStart drop durationChange emptied encrypted ended error gotPointerCapture input invalid keyDown keyPress keyUp load loadedData loadedMetadata loadStart lostPointerCapture mouseDown mouseMove mouseOut mouseOver mouseUp paste pause play playing pointerCancel pointerDown pointerMove pointerOut pointerOver pointerUp progress rateChange reset resize seeked seeking stalled submit suspend timeUpdate touchCancel touchEnd touchStart volumeChange scroll toggle touchMove waiting wheel".split(" ");function nr(t,r){sh.set(t,r),c(r,[t])}for(var Tc=0;Tc<ih.length;Tc++){var Lc=ih[Tc],fy=Lc.toLowerCase(),hy=Lc[0].toUpperCase()+Lc.slice(1);nr(fy,"on"+hy)}nr(eh,"onAnimationEnd"),nr(th,"onAnimationIteration"),nr(nh,"onAnimationStart"),nr("dblclick","onDoubleClick"),nr("focusin","onFocus"),nr("focusout","onBlur"),nr(rh,"onTransitionEnd"),d("onMouseEnter",["mouseout","mouseover"]),d("onMouseLeave",["mouseout","mouseover"]),d("onPointerEnter",["pointerout","pointerover"]),d("onPointerLeave",["pointerout","pointerover"]),c("onChange","change click focusin focusout input keydown keyup selectionchange".split(" ")),c("onSelect","focusout contextmenu dragend focusin keydown keyup mousedown mouseup selectionchange".split(" ")),c("onBeforeInput",["compositionend","keypress","textInput","paste"]),c("onCompositionEnd","compositionend focusout keydown keypress keyup mousedown".split(" ")),c("onCompositionStart","compositionstart focusout keydown keypress keyup mousedown".split(" ")),c("onCompositionUpdate","compositionupdate focusout keydown keypress keyup mousedown".split(" "));var Ci="abort canplay canplaythrough durationchange emptied encrypted ended error loadeddata loadedmetadata loadstart pause play playing progress ratechange resize seeked seeking stalled suspend timeupdate volumechange waiting".split(" "),py=new Set("cancel close invalid load scroll toggle".split(" ").concat(Ci));function lh(t,r,l){var u=t.type||"unknown-event";t.currentTarget=l,ic(u,r,void 0,t),t.currentTarget=null}function oh(t,r){r=(r&4)!==0;for(var l=0;l<t.length;l++){var u=t[l],h=u.event;u=u.listeners;e:{var v=void 0;if(r)for(var N=u.length-1;0<=N;N--){var T=u[N],$=T.instance,K=T.currentTarget;if(T=T.listener,$!==v&&h.isPropagationStopped())break e;lh(h,T,K),v=$}else for(N=0;N<u.length;N++){if(T=u[N],$=T.instance,K=T.currentTarget,T=T.listener,$!==v&&h.isPropagationStopped())break e;lh(h,T,K),v=$}}}if(is)throw t=ci,is=!1,ci=null,t}function Oe(t,r){var l=r[Bc];l===void 0&&(l=r[Bc]=new Set);var u=t+"__bubble";l.has(u)||(ah(r,t,2,!1),l.add(u))}function Ac(t,r,l){var u=0;r&&(u|=4),ah(l,t,u,r)}var to="_reactListening"+Math.random().toString(36).slice(2);function Ei(t){if(!t[to]){t[to]=!0,a.forEach(function(l){l!=="selectionchange"&&(py.has(l)||Ac(l,!1,t),Ac(l,!0,t))});var r=t.nodeType===9?t:t.ownerDocument;r===null||r[to]||(r[to]=!0,Ac("selectionchange",!1,r))}}function ah(t,r,l,u){switch(Pf(r)){case 1:var h=_1;break;case 4:h=M1;break;default:h=yc}l=h.bind(null,r,l,t),h=void 0,!ai||r!=="touchstart"&&r!=="touchmove"&&r!=="wheel"||(h=!0),u?h!==void 0?t.addEventListener(r,l,{capture:!0,passive:h}):t.addEventListener(r,l,!0):h!==void 0?t.addEventListener(r,l,{passive:h}):t.addEventListener(r,l,!1)}function Ic(t,r,l,u,h){var v=u;if((r&1)===0&&(r&2)===0&&u!==null)e:for(;;){if(u===null)return;var N=u.tag;if(N===3||N===4){var T=u.stateNode.containerInfo;if(T===h||T.nodeType===8&&T.parentNode===h)break;if(N===4)for(N=u.return;N!==null;){var $=N.tag;if(($===3||$===4)&&($=N.stateNode.containerInfo,$===h||$.nodeType===8&&$.parentNode===h))return;N=N.return}for(;T!==null;){if(N=_r(T),N===null)return;if($=N.tag,$===5||$===6){u=v=N;continue e}T=T.parentNode}}u=u.return}Ll(function(){var K=v,ie=ii(l),ue=[];e:{var se=sh.get(t);if(se!==void 0){var pe=wc,ge=t;switch(t){case"keypress":if(Ql(l)===0)break e;case"keydown":case"keyup":pe=W1;break;case"focusin":ge="focus",pe=Sc;break;case"focusout":ge="blur",pe=Sc;break;case"beforeblur":case"afterblur":pe=Sc;break;case"click":if(l.button===2)break e;case"auxclick":case"dblclick":case"mousedown":case"mousemove":case"mouseup":case"mouseout":case"mouseover":case"contextmenu":pe=Lf;break;case"drag":case"dragend":case"dragenter":case"dragexit":case"dragleave":case"dragover":case"dragstart":case"drop":pe=R1;break;case"touchcancel":case"touchend":case"touchmove":case"touchstart":pe=X1;break;case eh:case th:case nh:pe=A1;break;case rh:pe=Q1;break;case"scroll":pe=z1;break;case"wheel":pe=G1;break;case"copy":case"cut":case"paste":pe=$1;break;case"gotpointercapture":case"lostpointercapture":case"pointercancel":case"pointerdown":case"pointermove":case"pointerout":case"pointerover":case"pointerup":pe=If}var ye=(r&4)!==0,Ge=!ye&&t==="scroll",X=ye?se!==null?se+"Capture":null:se;ye=[];for(var B=K,Y;B!==null;){Y=B;var fe=Y.stateNode;if(Y.tag===5&&fe!==null&&(Y=fe,X!==null&&(fe=kr(B,X),fe!=null&&ye.push(_i(B,fe,Y)))),Ge)break;B=B.return}0<ye.length&&(se=new pe(se,ge,null,l,ie),ue.push({event:se,listeners:ye}))}}if((r&7)===0){e:{if(se=t==="mouseover"||t==="pointerover",pe=t==="mouseout"||t==="pointerout",se&&l!==si&&(ge=l.relatedTarget||l.fromElement)&&(_r(ge)||ge[Pn]))break e;if((pe||se)&&(se=ie.window===ie?ie:(se=ie.ownerDocument)?se.defaultView||se.parentWindow:window,pe?(ge=l.relatedTarget||l.toElement,pe=K,ge=ge?_r(ge):null,ge!==null&&(Ge=vn(ge),ge!==Ge||ge.tag!==5&&ge.tag!==6)&&(ge=null)):(pe=null,ge=K),pe!==ge)){if(ye=Lf,fe="onMouseLeave",X="onMouseEnter",B="mouse",(t==="pointerout"||t==="pointerover")&&(ye=If,fe="onPointerLeave",X="onPointerEnter",B="pointer"),Ge=pe==null?se:ys(pe),Y=ge==null?se:ys(ge),se=new ye(fe,B+"leave",pe,l,ie),se.target=Ge,se.relatedTarget=Y,fe=null,_r(ie)===K&&(ye=new ye(X,B+"enter",ge,l,ie),ye.target=Y,ye.relatedTarget=Ge,fe=ye),Ge=fe,pe&&ge)t:{for(ye=pe,X=ge,B=0,Y=ye;Y;Y=xs(Y))B++;for(Y=0,fe=X;fe;fe=xs(fe))Y++;for(;0<B-Y;)ye=xs(ye),B--;for(;0<Y-B;)X=xs(X),Y--;for(;B--;){if(ye===X||X!==null&&ye===X.alternate)break t;ye=xs(ye),X=xs(X)}ye=null}else ye=null;pe!==null&&ch(ue,se,pe,ye,!1),ge!==null&&Ge!==null&&ch(ue,Ge,ge,ye,!0)}}e:{if(se=K?ys(K):window,pe=se.nodeName&&se.nodeName.toLowerCase(),pe==="select"||pe==="input"&&se.type==="file")var ve=sy;else if(Bf(se))if(Wf)ve=ay;else{ve=ly;var Se=iy}else(pe=se.nodeName)&&pe.toLowerCase()==="input"&&(se.type==="checkbox"||se.type==="radio")&&(ve=oy);if(ve&&(ve=ve(t,K))){Vf(ue,ve,l,ie);break e}Se&&Se(t,se,K),t==="focusout"&&(Se=se._wrapperState)&&Se.controlled&&se.type==="number"&&wt(se,"number",se.value)}switch(Se=K?ys(K):window,t){case"focusin":(Bf(Se)||Se.contentEditable==="true")&&(ps=Se,zc=K,bi=null);break;case"focusout":bi=zc=ps=null;break;case"mousedown":Pc=!0;break;case"contextmenu":case"mouseup":case"dragend":Pc=!1,Zf(ue,l,ie);break;case"selectionchange":if(dy)break;case"keydown":case"keyup":Zf(ue,l,ie)}var be;if(Cc)e:{switch(t){case"compositionstart":var Ee="onCompositionStart";break e;case"compositionend":Ee="onCompositionEnd";break e;case"compositionupdate":Ee="onCompositionUpdate";break e}Ee=void 0}else hs?Hf(t,l)&&(Ee="onCompositionEnd"):t==="keydown"&&l.keyCode===229&&(Ee="onCompositionStart");Ee&&($f&&l.locale!=="ko"&&(hs||Ee!=="onCompositionStart"?Ee==="onCompositionEnd"&&hs&&(be=Rf()):(tr=ie,jc="value"in tr?tr.value:tr.textContent,hs=!0)),Se=no(K,Ee),0<Se.length&&(Ee=new Af(Ee,t,null,l,ie),ue.push({event:Ee,listeners:Se}),be?Ee.data=be:(be=Of(l),be!==null&&(Ee.data=be)))),(be=J1?ey(t,l):ty(t,l))&&(K=no(K,"onBeforeInput"),0<K.length&&(ie=new Af("onBeforeInput","beforeinput",null,l,ie),ue.push({event:ie,listeners:K}),ie.data=be))}oh(ue,r)})}function _i(t,r,l){return{instance:t,listener:r,currentTarget:l}}function no(t,r){for(var l=r+"Capture",u=[];t!==null;){var h=t,v=h.stateNode;h.tag===5&&v!==null&&(h=v,v=kr(t,l),v!=null&&u.unshift(_i(t,v,h)),v=kr(t,r),v!=null&&u.push(_i(t,v,h))),t=t.return}return u}function xs(t){if(t===null)return null;do t=t.return;while(t&&t.tag!==5);return t||null}function ch(t,r,l,u,h){for(var v=r._reactName,N=[];l!==null&&l!==u;){var T=l,$=T.alternate,K=T.stateNode;if($!==null&&$===u)break;T.tag===5&&K!==null&&(T=K,h?($=kr(l,v),$!=null&&N.unshift(_i(l,$,T))):h||($=kr(l,v),$!=null&&N.push(_i(l,$,T)))),l=l.return}N.length!==0&&t.push({event:r,listeners:N})}var my=/\r\n?/g,xy=/\u0000|\uFFFD/g;function uh(t){return(typeof t=="string"?t:""+t).replace(my,`
`).replace(xy,"")}function ro(t,r,l){if(r=uh(r),uh(t)!==r&&l)throw Error(i(425))}function so(){}var $c=null,Dc=null;function Fc(t,r){return t==="textarea"||t==="noscript"||typeof r.children=="string"||typeof r.children=="number"||typeof r.dangerouslySetInnerHTML=="object"&&r.dangerouslySetInnerHTML!==null&&r.dangerouslySetInnerHTML.__html!=null}var Hc=typeof setTimeout=="function"?setTimeout:void 0,gy=typeof clearTimeout=="function"?clearTimeout:void 0,dh=typeof Promise=="function"?Promise:void 0,yy=typeof queueMicrotask=="function"?queueMicrotask:typeof dh<"u"?function(t){return dh.resolve(null).then(t).catch(vy)}:Hc;function vy(t){setTimeout(function(){throw t})}function Oc(t,r){var l=r,u=0;do{var h=l.nextSibling;if(t.removeChild(l),h&&h.nodeType===8)if(l=h.data,l==="/$"){if(u===0){t.removeChild(h),yi(r);return}u--}else l!=="$"&&l!=="$?"&&l!=="$!"||u++;l=h}while(l);yi(r)}function rr(t){for(;t!=null;t=t.nextSibling){var r=t.nodeType;if(r===1||r===3)break;if(r===8){if(r=t.data,r==="$"||r==="$!"||r==="$?")break;if(r==="/$")return null}}return t}function fh(t){t=t.previousSibling;for(var r=0;t;){if(t.nodeType===8){var l=t.data;if(l==="$"||l==="$!"||l==="$?"){if(r===0)return t;r--}else l==="/$"&&r++}t=t.previousSibling}return null}var gs=Math.random().toString(36).slice(2),jn="__reactFiber$"+gs,Mi="__reactProps$"+gs,Pn="__reactContainer$"+gs,Bc="__reactEvents$"+gs,jy="__reactListeners$"+gs,wy="__reactHandles$"+gs;function _r(t){var r=t[jn];if(r)return r;for(var l=t.parentNode;l;){if(r=l[Pn]||l[jn]){if(l=r.alternate,r.child!==null||l!==null&&l.child!==null)for(t=fh(t);t!==null;){if(l=t[jn])return l;t=fh(t)}return r}t=l,l=t.parentNode}return null}function zi(t){return t=t[jn]||t[Pn],!t||t.tag!==5&&t.tag!==6&&t.tag!==13&&t.tag!==3?null:t}function ys(t){if(t.tag===5||t.tag===6)return t.stateNode;throw Error(i(33))}function io(t){return t[Mi]||null}var Vc=[],vs=-1;function sr(t){return{current:t}}function Be(t){0>vs||(t.current=Vc[vs],Vc[vs]=null,vs--)}function He(t,r){vs++,Vc[vs]=t.current,t.current=r}var ir={},ft=sr(ir),Nt=sr(!1),Mr=ir;function js(t,r){var l=t.type.contextTypes;if(!l)return ir;var u=t.stateNode;if(u&&u.__reactInternalMemoizedUnmaskedChildContext===r)return u.__reactInternalMemoizedMaskedChildContext;var h={},v;for(v in l)h[v]=r[v];return u&&(t=t.stateNode,t.__reactInternalMemoizedUnmaskedChildContext=r,t.__reactInternalMemoizedMaskedChildContext=h),h}function St(t){return t=t.childContextTypes,t!=null}function lo(){Be(Nt),Be(ft)}function hh(t,r,l){if(ft.current!==ir)throw Error(i(168));He(ft,r),He(Nt,l)}function ph(t,r,l){var u=t.stateNode;if(r=r.childContextTypes,typeof u.getChildContext!="function")return l;u=u.getChildContext();for(var h in u)if(!(h in r))throw Error(i(108,he(t)||"Unknown",h));return H({},l,u)}function oo(t){return t=(t=t.stateNode)&&t.__reactInternalMemoizedMergedChildContext||ir,Mr=ft.current,He(ft,t),He(Nt,Nt.current),!0}function mh(t,r,l){var u=t.stateNode;if(!u)throw Error(i(169));l?(t=ph(t,r,Mr),u.__reactInternalMemoizedMergedChildContext=t,Be(Nt),Be(ft),He(ft,t)):Be(Nt),He(Nt,l)}var Rn=null,ao=!1,Wc=!1;function xh(t){Rn===null?Rn=[t]:Rn.push(t)}function ky(t){ao=!0,xh(t)}function lr(){if(!Wc&&Rn!==null){Wc=!0;var t=0,r=Fe;try{var l=Rn;for(Fe=1;t<l.length;t++){var u=l[t];do u=u(!0);while(u!==null)}Rn=null,ao=!1}catch(h){throw Rn!==null&&(Rn=Rn.slice(t+1)),$l(fi,lr),h}finally{Fe=r,Wc=!1}}return null}var ws=[],ks=0,co=null,uo=0,Vt=[],Wt=0,zr=null,Tn=1,Ln="";function Pr(t,r){ws[ks++]=uo,ws[ks++]=co,co=t,uo=r}function gh(t,r,l){Vt[Wt++]=Tn,Vt[Wt++]=Ln,Vt[Wt++]=zr,zr=t;var u=Tn;t=Ln;var h=32-Rt(u)-1;u&=~(1<<h),l+=1;var v=32-Rt(r)+h;if(30<v){var N=h-h%5;v=(u&(1<<N)-1).toString(32),u>>=N,h-=N,Tn=1<<32-Rt(r)+h|l<<h|u,Ln=v+t}else Tn=1<<v|l<<h|u,Ln=t}function qc(t){t.return!==null&&(Pr(t,1),gh(t,1,0))}function Uc(t){for(;t===co;)co=ws[--ks],ws[ks]=null,uo=ws[--ks],ws[ks]=null;for(;t===zr;)zr=Vt[--Wt],Vt[Wt]=null,Ln=Vt[--Wt],Vt[Wt]=null,Tn=Vt[--Wt],Vt[Wt]=null}var Lt=null,At=null,We=!1,en=null;function yh(t,r){var l=Yt(5,null,null,0);l.elementType="DELETED",l.stateNode=r,l.return=t,r=t.deletions,r===null?(t.deletions=[l],t.flags|=16):r.push(l)}function vh(t,r){switch(t.tag){case 5:var l=t.type;return r=r.nodeType!==1||l.toLowerCase()!==r.nodeName.toLowerCase()?null:r,r!==null?(t.stateNode=r,Lt=t,At=rr(r.firstChild),!0):!1;case 6:return r=t.pendingProps===""||r.nodeType!==3?null:r,r!==null?(t.stateNode=r,Lt=t,At=null,!0):!1;case 13:return r=r.nodeType!==8?null:r,r!==null?(l=zr!==null?{id:Tn,overflow:Ln}:null,t.memoizedState={dehydrated:r,treeContext:l,retryLane:1073741824},l=Yt(18,null,null,0),l.stateNode=r,l.return=t,t.child=l,Lt=t,At=null,!0):!1;default:return!1}}function Xc(t){return(t.mode&1)!==0&&(t.flags&128)===0}function Yc(t){if(We){var r=At;if(r){var l=r;if(!vh(t,r)){if(Xc(t))throw Error(i(418));r=rr(l.nextSibling);var u=Lt;r&&vh(t,r)?yh(u,l):(t.flags=t.flags&-4097|2,We=!1,Lt=t)}}else{if(Xc(t))throw Error(i(418));t.flags=t.flags&-4097|2,We=!1,Lt=t}}}function jh(t){for(t=t.return;t!==null&&t.tag!==5&&t.tag!==3&&t.tag!==13;)t=t.return;Lt=t}function fo(t){if(t!==Lt)return!1;if(!We)return jh(t),We=!0,!1;var r;if((r=t.tag!==3)&&!(r=t.tag!==5)&&(r=t.type,r=r!=="head"&&r!=="body"&&!Fc(t.type,t.memoizedProps)),r&&(r=At)){if(Xc(t))throw wh(),Error(i(418));for(;r;)yh(t,r),r=rr(r.nextSibling)}if(jh(t),t.tag===13){if(t=t.memoizedState,t=t!==null?t.dehydrated:null,!t)throw Error(i(317));e:{for(t=t.nextSibling,r=0;t;){if(t.nodeType===8){var l=t.data;if(l==="/$"){if(r===0){At=rr(t.nextSibling);break e}r--}else l!=="$"&&l!=="$!"&&l!=="$?"||r++}t=t.nextSibling}At=null}}else At=Lt?rr(t.stateNode.nextSibling):null;return!0}function wh(){for(var t=At;t;)t=rr(t.nextSibling)}function Ns(){At=Lt=null,We=!1}function Qc(t){en===null?en=[t]:en.push(t)}var Ny=z.ReactCurrentBatchConfig;function Pi(t,r,l){if(t=l.ref,t!==null&&typeof t!="function"&&typeof t!="object"){if(l._owner){if(l=l._owner,l){if(l.tag!==1)throw Error(i(309));var u=l.stateNode}if(!u)throw Error(i(147,t));var h=u,v=""+t;return r!==null&&r.ref!==null&&typeof r.ref=="function"&&r.ref._stringRef===v?r.ref:(r=function(N){var T=h.refs;N===null?delete T[v]:T[v]=N},r._stringRef=v,r)}if(typeof t!="string")throw Error(i(284));if(!l._owner)throw Error(i(290,t))}return t}function ho(t,r){throw t=Object.prototype.toString.call(r),Error(i(31,t==="[object Object]"?"object with keys {"+Object.keys(r).join(", ")+"}":t))}function kh(t){var r=t._init;return r(t._payload)}function Nh(t){function r(X,B){if(t){var Y=X.deletions;Y===null?(X.deletions=[B],X.flags|=16):Y.push(B)}}function l(X,B){if(!t)return null;for(;B!==null;)r(X,B),B=B.sibling;return null}function u(X,B){for(X=new Map;B!==null;)B.key!==null?X.set(B.key,B):X.set(B.index,B),B=B.sibling;return X}function h(X,B){return X=pr(X,B),X.index=0,X.sibling=null,X}function v(X,B,Y){return X.index=Y,t?(Y=X.alternate,Y!==null?(Y=Y.index,Y<B?(X.flags|=2,B):Y):(X.flags|=2,B)):(X.flags|=1048576,B)}function N(X){return t&&X.alternate===null&&(X.flags|=2),X}function T(X,B,Y,fe){return B===null||B.tag!==6?(B=Hu(Y,X.mode,fe),B.return=X,B):(B=h(B,Y),B.return=X,B)}function $(X,B,Y,fe){var ve=Y.type;return ve===O?ie(X,B,Y.props.children,fe,Y.key):B!==null&&(B.elementType===ve||typeof ve=="object"&&ve!==null&&ve.$$typeof===q&&kh(ve)===B.type)?(fe=h(B,Y.props),fe.ref=Pi(X,B,Y),fe.return=X,fe):(fe=$o(Y.type,Y.key,Y.props,null,X.mode,fe),fe.ref=Pi(X,B,Y),fe.return=X,fe)}function K(X,B,Y,fe){return B===null||B.tag!==4||B.stateNode.containerInfo!==Y.containerInfo||B.stateNode.implementation!==Y.implementation?(B=Ou(Y,X.mode,fe),B.return=X,B):(B=h(B,Y.children||[]),B.return=X,B)}function ie(X,B,Y,fe,ve){return B===null||B.tag!==7?(B=Fr(Y,X.mode,fe,ve),B.return=X,B):(B=h(B,Y),B.return=X,B)}function ue(X,B,Y){if(typeof B=="string"&&B!==""||typeof B=="number")return B=Hu(""+B,X.mode,Y),B.return=X,B;if(typeof B=="object"&&B!==null){switch(B.$$typeof){case A:return Y=$o(B.type,B.key,B.props,null,X.mode,Y),Y.ref=Pi(X,null,B),Y.return=X,Y;case I:return B=Ou(B,X.mode,Y),B.return=X,B;case q:var fe=B._init;return ue(X,fe(B._payload),Y)}if(ut(B)||D(B))return B=Fr(B,X.mode,Y,null),B.return=X,B;ho(X,B)}return null}function se(X,B,Y,fe){var ve=B!==null?B.key:null;if(typeof Y=="string"&&Y!==""||typeof Y=="number")return ve!==null?null:T(X,B,""+Y,fe);if(typeof Y=="object"&&Y!==null){switch(Y.$$typeof){case A:return Y.key===ve?$(X,B,Y,fe):null;case I:return Y.key===ve?K(X,B,Y,fe):null;case q:return ve=Y._init,se(X,B,ve(Y._payload),fe)}if(ut(Y)||D(Y))return ve!==null?null:ie(X,B,Y,fe,null);ho(X,Y)}return null}function pe(X,B,Y,fe,ve){if(typeof fe=="string"&&fe!==""||typeof fe=="number")return X=X.get(Y)||null,T(B,X,""+fe,ve);if(typeof fe=="object"&&fe!==null){switch(fe.$$typeof){case A:return X=X.get(fe.key===null?Y:fe.key)||null,$(B,X,fe,ve);case I:return X=X.get(fe.key===null?Y:fe.key)||null,K(B,X,fe,ve);case q:var Se=fe._init;return pe(X,B,Y,Se(fe._payload),ve)}if(ut(fe)||D(fe))return X=X.get(Y)||null,ie(B,X,fe,ve,null);ho(B,fe)}return null}function ge(X,B,Y,fe){for(var ve=null,Se=null,be=B,Ee=B=0,lt=null;be!==null&&Ee<Y.length;Ee++){be.index>Ee?(lt=be,be=null):lt=be.sibling;var Le=se(X,be,Y[Ee],fe);if(Le===null){be===null&&(be=lt);break}t&&be&&Le.alternate===null&&r(X,be),B=v(Le,B,Ee),Se===null?ve=Le:Se.sibling=Le,Se=Le,be=lt}if(Ee===Y.length)return l(X,be),We&&Pr(X,Ee),ve;if(be===null){for(;Ee<Y.length;Ee++)be=ue(X,Y[Ee],fe),be!==null&&(B=v(be,B,Ee),Se===null?ve=be:Se.sibling=be,Se=be);return We&&Pr(X,Ee),ve}for(be=u(X,be);Ee<Y.length;Ee++)lt=pe(be,X,Ee,Y[Ee],fe),lt!==null&&(t&&lt.alternate!==null&&be.delete(lt.key===null?Ee:lt.key),B=v(lt,B,Ee),Se===null?ve=lt:Se.sibling=lt,Se=lt);return t&&be.forEach(function(mr){return r(X,mr)}),We&&Pr(X,Ee),ve}function ye(X,B,Y,fe){var ve=D(Y);if(typeof ve!="function")throw Error(i(150));if(Y=ve.call(Y),Y==null)throw Error(i(151));for(var Se=ve=null,be=B,Ee=B=0,lt=null,Le=Y.next();be!==null&&!Le.done;Ee++,Le=Y.next()){be.index>Ee?(lt=be,be=null):lt=be.sibling;var mr=se(X,be,Le.value,fe);if(mr===null){be===null&&(be=lt);break}t&&be&&mr.alternate===null&&r(X,be),B=v(mr,B,Ee),Se===null?ve=mr:Se.sibling=mr,Se=mr,be=lt}if(Le.done)return l(X,be),We&&Pr(X,Ee),ve;if(be===null){for(;!Le.done;Ee++,Le=Y.next())Le=ue(X,Le.value,fe),Le!==null&&(B=v(Le,B,Ee),Se===null?ve=Le:Se.sibling=Le,Se=Le);return We&&Pr(X,Ee),ve}for(be=u(X,be);!Le.done;Ee++,Le=Y.next())Le=pe(be,X,Ee,Le.value,fe),Le!==null&&(t&&Le.alternate!==null&&be.delete(Le.key===null?Ee:Le.key),B=v(Le,B,Ee),Se===null?ve=Le:Se.sibling=Le,Se=Le);return t&&be.forEach(function(nv){return r(X,nv)}),We&&Pr(X,Ee),ve}function Ge(X,B,Y,fe){if(typeof Y=="object"&&Y!==null&&Y.type===O&&Y.key===null&&(Y=Y.props.children),typeof Y=="object"&&Y!==null){switch(Y.$$typeof){case A:e:{for(var ve=Y.key,Se=B;Se!==null;){if(Se.key===ve){if(ve=Y.type,ve===O){if(Se.tag===7){l(X,Se.sibling),B=h(Se,Y.props.children),B.return=X,X=B;break e}}else if(Se.elementType===ve||typeof ve=="object"&&ve!==null&&ve.$$typeof===q&&kh(ve)===Se.type){l(X,Se.sibling),B=h(Se,Y.props),B.ref=Pi(X,Se,Y),B.return=X,X=B;break e}l(X,Se);break}else r(X,Se);Se=Se.sibling}Y.type===O?(B=Fr(Y.props.children,X.mode,fe,Y.key),B.return=X,X=B):(fe=$o(Y.type,Y.key,Y.props,null,X.mode,fe),fe.ref=Pi(X,B,Y),fe.return=X,X=fe)}return N(X);case I:e:{for(Se=Y.key;B!==null;){if(B.key===Se)if(B.tag===4&&B.stateNode.containerInfo===Y.containerInfo&&B.stateNode.implementation===Y.implementation){l(X,B.sibling),B=h(B,Y.children||[]),B.return=X,X=B;break e}else{l(X,B);break}else r(X,B);B=B.sibling}B=Ou(Y,X.mode,fe),B.return=X,X=B}return N(X);case q:return Se=Y._init,Ge(X,B,Se(Y._payload),fe)}if(ut(Y))return ge(X,B,Y,fe);if(D(Y))return ye(X,B,Y,fe);ho(X,Y)}return typeof Y=="string"&&Y!==""||typeof Y=="number"?(Y=""+Y,B!==null&&B.tag===6?(l(X,B.sibling),B=h(B,Y),B.return=X,X=B):(l(X,B),B=Hu(Y,X.mode,fe),B.return=X,X=B),N(X)):l(X,B)}return Ge}var Ss=Nh(!0),Sh=Nh(!1),po=sr(null),mo=null,bs=null,Kc=null;function Gc(){Kc=bs=mo=null}function Zc(t){var r=po.current;Be(po),t._currentValue=r}function Jc(t,r,l){for(;t!==null;){var u=t.alternate;if((t.childLanes&r)!==r?(t.childLanes|=r,u!==null&&(u.childLanes|=r)):u!==null&&(u.childLanes&r)!==r&&(u.childLanes|=r),t===l)break;t=t.return}}function Cs(t,r){mo=t,Kc=bs=null,t=t.dependencies,t!==null&&t.firstContext!==null&&((t.lanes&r)!==0&&(bt=!0),t.firstContext=null)}function qt(t){var r=t._currentValue;if(Kc!==t)if(t={context:t,memoizedValue:r,next:null},bs===null){if(mo===null)throw Error(i(308));bs=t,mo.dependencies={lanes:0,firstContext:t}}else bs=bs.next=t;return r}var Rr=null;function eu(t){Rr===null?Rr=[t]:Rr.push(t)}function bh(t,r,l,u){var h=r.interleaved;return h===null?(l.next=l,eu(r)):(l.next=h.next,h.next=l),r.interleaved=l,An(t,u)}function An(t,r){t.lanes|=r;var l=t.alternate;for(l!==null&&(l.lanes|=r),l=t,t=t.return;t!==null;)t.childLanes|=r,l=t.alternate,l!==null&&(l.childLanes|=r),l=t,t=t.return;return l.tag===3?l.stateNode:null}var or=!1;function tu(t){t.updateQueue={baseState:t.memoizedState,firstBaseUpdate:null,lastBaseUpdate:null,shared:{pending:null,interleaved:null,lanes:0},effects:null}}function Ch(t,r){t=t.updateQueue,r.updateQueue===t&&(r.updateQueue={baseState:t.baseState,firstBaseUpdate:t.firstBaseUpdate,lastBaseUpdate:t.lastBaseUpdate,shared:t.shared,effects:t.effects})}function In(t,r){return{eventTime:t,lane:r,tag:0,payload:null,callback:null,next:null}}function ar(t,r,l){var u=t.updateQueue;if(u===null)return null;if(u=u.shared,(Re&2)!==0){var h=u.pending;return h===null?r.next=r:(r.next=h.next,h.next=r),u.pending=r,An(t,l)}return h=u.interleaved,h===null?(r.next=r,eu(u)):(r.next=h.next,h.next=r),u.interleaved=r,An(t,l)}function xo(t,r,l){if(r=r.updateQueue,r!==null&&(r=r.shared,(l&4194240)!==0)){var u=r.lanes;u&=t.pendingLanes,l|=u,r.lanes=l,us(t,l)}}function Eh(t,r){var l=t.updateQueue,u=t.alternate;if(u!==null&&(u=u.updateQueue,l===u)){var h=null,v=null;if(l=l.firstBaseUpdate,l!==null){do{var N={eventTime:l.eventTime,lane:l.lane,tag:l.tag,payload:l.payload,callback:l.callback,next:null};v===null?h=v=N:v=v.next=N,l=l.next}while(l!==null);v===null?h=v=r:v=v.next=r}else h=v=r;l={baseState:u.baseState,firstBaseUpdate:h,lastBaseUpdate:v,shared:u.shared,effects:u.effects},t.updateQueue=l;return}t=l.lastBaseUpdate,t===null?l.firstBaseUpdate=r:t.next=r,l.lastBaseUpdate=r}function go(t,r,l,u){var h=t.updateQueue;or=!1;var v=h.firstBaseUpdate,N=h.lastBaseUpdate,T=h.shared.pending;if(T!==null){h.shared.pending=null;var $=T,K=$.next;$.next=null,N===null?v=K:N.next=K,N=$;var ie=t.alternate;ie!==null&&(ie=ie.updateQueue,T=ie.lastBaseUpdate,T!==N&&(T===null?ie.firstBaseUpdate=K:T.next=K,ie.lastBaseUpdate=$))}if(v!==null){var ue=h.baseState;N=0,ie=K=$=null,T=v;do{var se=T.lane,pe=T.eventTime;if((u&se)===se){ie!==null&&(ie=ie.next={eventTime:pe,lane:0,tag:T.tag,payload:T.payload,callback:T.callback,next:null});e:{var ge=t,ye=T;switch(se=r,pe=l,ye.tag){case 1:if(ge=ye.payload,typeof ge=="function"){ue=ge.call(pe,ue,se);break e}ue=ge;break e;case 3:ge.flags=ge.flags&-65537|128;case 0:if(ge=ye.payload,se=typeof ge=="function"?ge.call(pe,ue,se):ge,se==null)break e;ue=H({},ue,se);break e;case 2:or=!0}}T.callback!==null&&T.lane!==0&&(t.flags|=64,se=h.effects,se===null?h.effects=[T]:se.push(T))}else pe={eventTime:pe,lane:se,tag:T.tag,payload:T.payload,callback:T.callback,next:null},ie===null?(K=ie=pe,$=ue):ie=ie.next=pe,N|=se;if(T=T.next,T===null){if(T=h.shared.pending,T===null)break;se=T,T=se.next,se.next=null,h.lastBaseUpdate=se,h.shared.pending=null}}while(!0);if(ie===null&&($=ue),h.baseState=$,h.firstBaseUpdate=K,h.lastBaseUpdate=ie,r=h.shared.interleaved,r!==null){h=r;do N|=h.lane,h=h.next;while(h!==r)}else v===null&&(h.shared.lanes=0);Ar|=N,t.lanes=N,t.memoizedState=ue}}function _h(t,r,l){if(t=r.effects,r.effects=null,t!==null)for(r=0;r<t.length;r++){var u=t[r],h=u.callback;if(h!==null){if(u.callback=null,u=l,typeof h!="function")throw Error(i(191,h));h.call(u)}}}var Ri={},wn=sr(Ri),Ti=sr(Ri),Li=sr(Ri);function Tr(t){if(t===Ri)throw Error(i(174));return t}function nu(t,r){switch(He(Li,r),He(Ti,t),He(wn,Ri),t=r.nodeType,t){case 9:case 11:r=(r=r.documentElement)?r.namespaceURI:zt(null,"");break;default:t=t===8?r.parentNode:r,r=t.namespaceURI||null,t=t.tagName,r=zt(r,t)}Be(wn),He(wn,r)}function Es(){Be(wn),Be(Ti),Be(Li)}function Mh(t){Tr(Li.current);var r=Tr(wn.current),l=zt(r,t.type);r!==l&&(He(Ti,t),He(wn,l))}function ru(t){Ti.current===t&&(Be(wn),Be(Ti))}var Xe=sr(0);function yo(t){for(var r=t;r!==null;){if(r.tag===13){var l=r.memoizedState;if(l!==null&&(l=l.dehydrated,l===null||l.data==="$?"||l.data==="$!"))return r}else if(r.tag===19&&r.memoizedProps.revealOrder!==void 0){if((r.flags&128)!==0)return r}else if(r.child!==null){r.child.return=r,r=r.child;continue}if(r===t)break;for(;r.sibling===null;){if(r.return===null||r.return===t)return null;r=r.return}r.sibling.return=r.return,r=r.sibling}return null}var su=[];function iu(){for(var t=0;t<su.length;t++)su[t]._workInProgressVersionPrimary=null;su.length=0}var vo=z.ReactCurrentDispatcher,lu=z.ReactCurrentBatchConfig,Lr=0,Ye=null,tt=null,st=null,jo=!1,Ai=!1,Ii=0,Sy=0;function ht(){throw Error(i(321))}function ou(t,r){if(r===null)return!1;for(var l=0;l<r.length&&l<t.length;l++)if(!Jt(t[l],r[l]))return!1;return!0}function au(t,r,l,u,h,v){if(Lr=v,Ye=r,r.memoizedState=null,r.updateQueue=null,r.lanes=0,vo.current=t===null||t.memoizedState===null?_y:My,t=l(u,h),Ai){v=0;do{if(Ai=!1,Ii=0,25<=v)throw Error(i(301));v+=1,st=tt=null,r.updateQueue=null,vo.current=zy,t=l(u,h)}while(Ai)}if(vo.current=No,r=tt!==null&&tt.next!==null,Lr=0,st=tt=Ye=null,jo=!1,r)throw Error(i(300));return t}function cu(){var t=Ii!==0;return Ii=0,t}function kn(){var t={memoizedState:null,baseState:null,baseQueue:null,queue:null,next:null};return st===null?Ye.memoizedState=st=t:st=st.next=t,st}function Ut(){if(tt===null){var t=Ye.alternate;t=t!==null?t.memoizedState:null}else t=tt.next;var r=st===null?Ye.memoizedState:st.next;if(r!==null)st=r,tt=t;else{if(t===null)throw Error(i(310));tt=t,t={memoizedState:tt.memoizedState,baseState:tt.baseState,baseQueue:tt.baseQueue,queue:tt.queue,next:null},st===null?Ye.memoizedState=st=t:st=st.next=t}return st}function $i(t,r){return typeof r=="function"?r(t):r}function uu(t){var r=Ut(),l=r.queue;if(l===null)throw Error(i(311));l.lastRenderedReducer=t;var u=tt,h=u.baseQueue,v=l.pending;if(v!==null){if(h!==null){var N=h.next;h.next=v.next,v.next=N}u.baseQueue=h=v,l.pending=null}if(h!==null){v=h.next,u=u.baseState;var T=N=null,$=null,K=v;do{var ie=K.lane;if((Lr&ie)===ie)$!==null&&($=$.next={lane:0,action:K.action,hasEagerState:K.hasEagerState,eagerState:K.eagerState,next:null}),u=K.hasEagerState?K.eagerState:t(u,K.action);else{var ue={lane:ie,action:K.action,hasEagerState:K.hasEagerState,eagerState:K.eagerState,next:null};$===null?(T=$=ue,N=u):$=$.next=ue,Ye.lanes|=ie,Ar|=ie}K=K.next}while(K!==null&&K!==v);$===null?N=u:$.next=T,Jt(u,r.memoizedState)||(bt=!0),r.memoizedState=u,r.baseState=N,r.baseQueue=$,l.lastRenderedState=u}if(t=l.interleaved,t!==null){h=t;do v=h.lane,Ye.lanes|=v,Ar|=v,h=h.next;while(h!==t)}else h===null&&(l.lanes=0);return[r.memoizedState,l.dispatch]}function du(t){var r=Ut(),l=r.queue;if(l===null)throw Error(i(311));l.lastRenderedReducer=t;var u=l.dispatch,h=l.pending,v=r.memoizedState;if(h!==null){l.pending=null;var N=h=h.next;do v=t(v,N.action),N=N.next;while(N!==h);Jt(v,r.memoizedState)||(bt=!0),r.memoizedState=v,r.baseQueue===null&&(r.baseState=v),l.lastRenderedState=v}return[v,u]}function zh(){}function Ph(t,r){var l=Ye,u=Ut(),h=r(),v=!Jt(u.memoizedState,h);if(v&&(u.memoizedState=h,bt=!0),u=u.queue,fu(Lh.bind(null,l,u,t),[t]),u.getSnapshot!==r||v||st!==null&&st.memoizedState.tag&1){if(l.flags|=2048,Di(9,Th.bind(null,l,u,h,r),void 0,null),it===null)throw Error(i(349));(Lr&30)!==0||Rh(l,r,h)}return h}function Rh(t,r,l){t.flags|=16384,t={getSnapshot:r,value:l},r=Ye.updateQueue,r===null?(r={lastEffect:null,stores:null},Ye.updateQueue=r,r.stores=[t]):(l=r.stores,l===null?r.stores=[t]:l.push(t))}function Th(t,r,l,u){r.value=l,r.getSnapshot=u,Ah(r)&&Ih(t)}function Lh(t,r,l){return l(function(){Ah(r)&&Ih(t)})}function Ah(t){var r=t.getSnapshot;t=t.value;try{var l=r();return!Jt(t,l)}catch{return!0}}function Ih(t){var r=An(t,1);r!==null&&sn(r,t,1,-1)}function $h(t){var r=kn();return typeof t=="function"&&(t=t()),r.memoizedState=r.baseState=t,t={pending:null,interleaved:null,lanes:0,dispatch:null,lastRenderedReducer:$i,lastRenderedState:t},r.queue=t,t=t.dispatch=Ey.bind(null,Ye,t),[r.memoizedState,t]}function Di(t,r,l,u){return t={tag:t,create:r,destroy:l,deps:u,next:null},r=Ye.updateQueue,r===null?(r={lastEffect:null,stores:null},Ye.updateQueue=r,r.lastEffect=t.next=t):(l=r.lastEffect,l===null?r.lastEffect=t.next=t:(u=l.next,l.next=t,t.next=u,r.lastEffect=t)),t}function Dh(){return Ut().memoizedState}function wo(t,r,l,u){var h=kn();Ye.flags|=t,h.memoizedState=Di(1|r,l,void 0,u===void 0?null:u)}function ko(t,r,l,u){var h=Ut();u=u===void 0?null:u;var v=void 0;if(tt!==null){var N=tt.memoizedState;if(v=N.destroy,u!==null&&ou(u,N.deps)){h.memoizedState=Di(r,l,v,u);return}}Ye.flags|=t,h.memoizedState=Di(1|r,l,v,u)}function Fh(t,r){return wo(8390656,8,t,r)}function fu(t,r){return ko(2048,8,t,r)}function Hh(t,r){return ko(4,2,t,r)}function Oh(t,r){return ko(4,4,t,r)}function Bh(t,r){if(typeof r=="function")return t=t(),r(t),function(){r(null)};if(r!=null)return t=t(),r.current=t,function(){r.current=null}}function Vh(t,r,l){return l=l!=null?l.concat([t]):null,ko(4,4,Bh.bind(null,r,t),l)}function hu(){}function Wh(t,r){var l=Ut();r=r===void 0?null:r;var u=l.memoizedState;return u!==null&&r!==null&&ou(r,u[1])?u[0]:(l.memoizedState=[t,r],t)}function qh(t,r){var l=Ut();r=r===void 0?null:r;var u=l.memoizedState;return u!==null&&r!==null&&ou(r,u[1])?u[0]:(t=t(),l.memoizedState=[t,r],t)}function Uh(t,r,l){return(Lr&21)===0?(t.baseState&&(t.baseState=!1,bt=!0),t.memoizedState=l):(Jt(l,r)||(l=Vl(),Ye.lanes|=l,Ar|=l,t.baseState=!0),r)}function by(t,r){var l=Fe;Fe=l!==0&&4>l?l:4,t(!0);var u=lu.transition;lu.transition={};try{t(!1),r()}finally{Fe=l,lu.transition=u}}function Xh(){return Ut().memoizedState}function Cy(t,r,l){var u=fr(t);if(l={lane:u,action:l,hasEagerState:!1,eagerState:null,next:null},Yh(t))Qh(r,l);else if(l=bh(t,r,l,u),l!==null){var h=vt();sn(l,t,u,h),Kh(l,r,u)}}function Ey(t,r,l){var u=fr(t),h={lane:u,action:l,hasEagerState:!1,eagerState:null,next:null};if(Yh(t))Qh(r,h);else{var v=t.alternate;if(t.lanes===0&&(v===null||v.lanes===0)&&(v=r.lastRenderedReducer,v!==null))try{var N=r.lastRenderedState,T=v(N,l);if(h.hasEagerState=!0,h.eagerState=T,Jt(T,N)){var $=r.interleaved;$===null?(h.next=h,eu(r)):(h.next=$.next,$.next=h),r.interleaved=h;return}}catch{}finally{}l=bh(t,r,h,u),l!==null&&(h=vt(),sn(l,t,u,h),Kh(l,r,u))}}function Yh(t){var r=t.alternate;return t===Ye||r!==null&&r===Ye}function Qh(t,r){Ai=jo=!0;var l=t.pending;l===null?r.next=r:(r.next=l.next,l.next=r),t.pending=r}function Kh(t,r,l){if((l&4194240)!==0){var u=r.lanes;u&=t.pendingLanes,l|=u,r.lanes=l,us(t,l)}}var No={readContext:qt,useCallback:ht,useContext:ht,useEffect:ht,useImperativeHandle:ht,useInsertionEffect:ht,useLayoutEffect:ht,useMemo:ht,useReducer:ht,useRef:ht,useState:ht,useDebugValue:ht,useDeferredValue:ht,useTransition:ht,useMutableSource:ht,useSyncExternalStore:ht,useId:ht,unstable_isNewReconciler:!1},_y={readContext:qt,useCallback:function(t,r){return kn().memoizedState=[t,r===void 0?null:r],t},useContext:qt,useEffect:Fh,useImperativeHandle:function(t,r,l){return l=l!=null?l.concat([t]):null,wo(4194308,4,Bh.bind(null,r,t),l)},useLayoutEffect:function(t,r){return wo(4194308,4,t,r)},useInsertionEffect:function(t,r){return wo(4,2,t,r)},useMemo:function(t,r){var l=kn();return r=r===void 0?null:r,t=t(),l.memoizedState=[t,r],t},useReducer:function(t,r,l){var u=kn();return r=l!==void 0?l(r):r,u.memoizedState=u.baseState=r,t={pending:null,interleaved:null,lanes:0,dispatch:null,lastRenderedReducer:t,lastRenderedState:r},u.queue=t,t=t.dispatch=Cy.bind(null,Ye,t),[u.memoizedState,t]},useRef:function(t){var r=kn();return t={current:t},r.memoizedState=t},useState:$h,useDebugValue:hu,useDeferredValue:function(t){return kn().memoizedState=t},useTransition:function(){var t=$h(!1),r=t[0];return t=by.bind(null,t[1]),kn().memoizedState=t,[r,t]},useMutableSource:function(){},useSyncExternalStore:function(t,r,l){var u=Ye,h=kn();if(We){if(l===void 0)throw Error(i(407));l=l()}else{if(l=r(),it===null)throw Error(i(349));(Lr&30)!==0||Rh(u,r,l)}h.memoizedState=l;var v={value:l,getSnapshot:r};return h.queue=v,Fh(Lh.bind(null,u,v,t),[t]),u.flags|=2048,Di(9,Th.bind(null,u,v,l,r),void 0,null),l},useId:function(){var t=kn(),r=it.identifierPrefix;if(We){var l=Ln,u=Tn;l=(u&~(1<<32-Rt(u)-1)).toString(32)+l,r=":"+r+"R"+l,l=Ii++,0<l&&(r+="H"+l.toString(32)),r+=":"}else l=Sy++,r=":"+r+"r"+l.toString(32)+":";return t.memoizedState=r},unstable_isNewReconciler:!1},My={readContext:qt,useCallback:Wh,useContext:qt,useEffect:fu,useImperativeHandle:Vh,useInsertionEffect:Hh,useLayoutEffect:Oh,useMemo:qh,useReducer:uu,useRef:Dh,useState:function(){return uu($i)},useDebugValue:hu,useDeferredValue:function(t){var r=Ut();return Uh(r,tt.memoizedState,t)},useTransition:function(){var t=uu($i)[0],r=Ut().memoizedState;return[t,r]},useMutableSource:zh,useSyncExternalStore:Ph,useId:Xh,unstable_isNewReconciler:!1},zy={readContext:qt,useCallback:Wh,useContext:qt,useEffect:fu,useImperativeHandle:Vh,useInsertionEffect:Hh,useLayoutEffect:Oh,useMemo:qh,useReducer:du,useRef:Dh,useState:function(){return du($i)},useDebugValue:hu,useDeferredValue:function(t){var r=Ut();return tt===null?r.memoizedState=t:Uh(r,tt.memoizedState,t)},useTransition:function(){var t=du($i)[0],r=Ut().memoizedState;return[t,r]},useMutableSource:zh,useSyncExternalStore:Ph,useId:Xh,unstable_isNewReconciler:!1};function tn(t,r){if(t&&t.defaultProps){r=H({},r),t=t.defaultProps;for(var l in t)r[l]===void 0&&(r[l]=t[l]);return r}return r}function pu(t,r,l,u){r=t.memoizedState,l=l(u,r),l=l==null?r:H({},r,l),t.memoizedState=l,t.lanes===0&&(t.updateQueue.baseState=l)}var So={isMounted:function(t){return(t=t._reactInternals)?vn(t)===t:!1},enqueueSetState:function(t,r,l){t=t._reactInternals;var u=vt(),h=fr(t),v=In(u,h);v.payload=r,l!=null&&(v.callback=l),r=ar(t,v,h),r!==null&&(sn(r,t,h,u),xo(r,t,h))},enqueueReplaceState:function(t,r,l){t=t._reactInternals;var u=vt(),h=fr(t),v=In(u,h);v.tag=1,v.payload=r,l!=null&&(v.callback=l),r=ar(t,v,h),r!==null&&(sn(r,t,h,u),xo(r,t,h))},enqueueForceUpdate:function(t,r){t=t._reactInternals;var l=vt(),u=fr(t),h=In(l,u);h.tag=2,r!=null&&(h.callback=r),r=ar(t,h,u),r!==null&&(sn(r,t,u,l),xo(r,t,u))}};function Gh(t,r,l,u,h,v,N){return t=t.stateNode,typeof t.shouldComponentUpdate=="function"?t.shouldComponentUpdate(u,v,N):r.prototype&&r.prototype.isPureReactComponent?!Si(l,u)||!Si(h,v):!0}function Zh(t,r,l){var u=!1,h=ir,v=r.contextType;return typeof v=="object"&&v!==null?v=qt(v):(h=St(r)?Mr:ft.current,u=r.contextTypes,v=(u=u!=null)?js(t,h):ir),r=new r(l,v),t.memoizedState=r.state!==null&&r.state!==void 0?r.state:null,r.updater=So,t.stateNode=r,r._reactInternals=t,u&&(t=t.stateNode,t.__reactInternalMemoizedUnmaskedChildContext=h,t.__reactInternalMemoizedMaskedChildContext=v),r}function Jh(t,r,l,u){t=r.state,typeof r.componentWillReceiveProps=="function"&&r.componentWillReceiveProps(l,u),typeof r.UNSAFE_componentWillReceiveProps=="function"&&r.UNSAFE_componentWillReceiveProps(l,u),r.state!==t&&So.enqueueReplaceState(r,r.state,null)}function mu(t,r,l,u){var h=t.stateNode;h.props=l,h.state=t.memoizedState,h.refs={},tu(t);var v=r.contextType;typeof v=="object"&&v!==null?h.context=qt(v):(v=St(r)?Mr:ft.current,h.context=js(t,v)),h.state=t.memoizedState,v=r.getDerivedStateFromProps,typeof v=="function"&&(pu(t,r,v,l),h.state=t.memoizedState),typeof r.getDerivedStateFromProps=="function"||typeof h.getSnapshotBeforeUpdate=="function"||typeof h.UNSAFE_componentWillMount!="function"&&typeof h.componentWillMount!="function"||(r=h.state,typeof h.componentWillMount=="function"&&h.componentWillMount(),typeof h.UNSAFE_componentWillMount=="function"&&h.UNSAFE_componentWillMount(),r!==h.state&&So.enqueueReplaceState(h,h.state,null),go(t,l,h,u),h.state=t.memoizedState),typeof h.componentDidMount=="function"&&(t.flags|=4194308)}function _s(t,r){try{var l="",u=r;do l+=oe(u),u=u.return;while(u);var h=l}catch(v){h=`
Error generating stack: `+v.message+`
`+v.stack}return{value:t,source:r,stack:h,digest:null}}function xu(t,r,l){return{value:t,source:null,stack:l??null,digest:r??null}}function gu(t,r){try{console.error(r.value)}catch(l){setTimeout(function(){throw l})}}var Py=typeof WeakMap=="function"?WeakMap:Map;function ep(t,r,l){l=In(-1,l),l.tag=3,l.payload={element:null};var u=r.value;return l.callback=function(){Po||(Po=!0,Ru=u),gu(t,r)},l}function tp(t,r,l){l=In(-1,l),l.tag=3;var u=t.type.getDerivedStateFromError;if(typeof u=="function"){var h=r.value;l.payload=function(){return u(h)},l.callback=function(){gu(t,r)}}var v=t.stateNode;return v!==null&&typeof v.componentDidCatch=="function"&&(l.callback=function(){gu(t,r),typeof u!="function"&&(ur===null?ur=new Set([this]):ur.add(this));var N=r.stack;this.componentDidCatch(r.value,{componentStack:N!==null?N:""})}),l}function np(t,r,l){var u=t.pingCache;if(u===null){u=t.pingCache=new Py;var h=new Set;u.set(r,h)}else h=u.get(r),h===void 0&&(h=new Set,u.set(r,h));h.has(l)||(h.add(l),t=qy.bind(null,t,r,l),r.then(t,t))}function rp(t){do{var r;if((r=t.tag===13)&&(r=t.memoizedState,r=r!==null?r.dehydrated!==null:!0),r)return t;t=t.return}while(t!==null);return null}function sp(t,r,l,u,h){return(t.mode&1)===0?(t===r?t.flags|=65536:(t.flags|=128,l.flags|=131072,l.flags&=-52805,l.tag===1&&(l.alternate===null?l.tag=17:(r=In(-1,1),r.tag=2,ar(l,r,1))),l.lanes|=1),t):(t.flags|=65536,t.lanes=h,t)}var Ry=z.ReactCurrentOwner,bt=!1;function yt(t,r,l,u){r.child=t===null?Sh(r,null,l,u):Ss(r,t.child,l,u)}function ip(t,r,l,u,h){l=l.render;var v=r.ref;return Cs(r,h),u=au(t,r,l,u,v,h),l=cu(),t!==null&&!bt?(r.updateQueue=t.updateQueue,r.flags&=-2053,t.lanes&=~h,$n(t,r,h)):(We&&l&&qc(r),r.flags|=1,yt(t,r,u,h),r.child)}function lp(t,r,l,u,h){if(t===null){var v=l.type;return typeof v=="function"&&!Fu(v)&&v.defaultProps===void 0&&l.compare===null&&l.defaultProps===void 0?(r.tag=15,r.type=v,op(t,r,v,u,h)):(t=$o(l.type,null,u,r,r.mode,h),t.ref=r.ref,t.return=r,r.child=t)}if(v=t.child,(t.lanes&h)===0){var N=v.memoizedProps;if(l=l.compare,l=l!==null?l:Si,l(N,u)&&t.ref===r.ref)return $n(t,r,h)}return r.flags|=1,t=pr(v,u),t.ref=r.ref,t.return=r,r.child=t}function op(t,r,l,u,h){if(t!==null){var v=t.memoizedProps;if(Si(v,u)&&t.ref===r.ref)if(bt=!1,r.pendingProps=u=v,(t.lanes&h)!==0)(t.flags&131072)!==0&&(bt=!0);else return r.lanes=t.lanes,$n(t,r,h)}return yu(t,r,l,u,h)}function ap(t,r,l){var u=r.pendingProps,h=u.children,v=t!==null?t.memoizedState:null;if(u.mode==="hidden")if((r.mode&1)===0)r.memoizedState={baseLanes:0,cachePool:null,transitions:null},He(zs,It),It|=l;else{if((l&1073741824)===0)return t=v!==null?v.baseLanes|l:l,r.lanes=r.childLanes=1073741824,r.memoizedState={baseLanes:t,cachePool:null,transitions:null},r.updateQueue=null,He(zs,It),It|=t,null;r.memoizedState={baseLanes:0,cachePool:null,transitions:null},u=v!==null?v.baseLanes:l,He(zs,It),It|=u}else v!==null?(u=v.baseLanes|l,r.memoizedState=null):u=l,He(zs,It),It|=u;return yt(t,r,h,l),r.child}function cp(t,r){var l=r.ref;(t===null&&l!==null||t!==null&&t.ref!==l)&&(r.flags|=512,r.flags|=2097152)}function yu(t,r,l,u,h){var v=St(l)?Mr:ft.current;return v=js(r,v),Cs(r,h),l=au(t,r,l,u,v,h),u=cu(),t!==null&&!bt?(r.updateQueue=t.updateQueue,r.flags&=-2053,t.lanes&=~h,$n(t,r,h)):(We&&u&&qc(r),r.flags|=1,yt(t,r,l,h),r.child)}function up(t,r,l,u,h){if(St(l)){var v=!0;oo(r)}else v=!1;if(Cs(r,h),r.stateNode===null)Co(t,r),Zh(r,l,u),mu(r,l,u,h),u=!0;else if(t===null){var N=r.stateNode,T=r.memoizedProps;N.props=T;var $=N.context,K=l.contextType;typeof K=="object"&&K!==null?K=qt(K):(K=St(l)?Mr:ft.current,K=js(r,K));var ie=l.getDerivedStateFromProps,ue=typeof ie=="function"||typeof N.getSnapshotBeforeUpdate=="function";ue||typeof N.UNSAFE_componentWillReceiveProps!="function"&&typeof N.componentWillReceiveProps!="function"||(T!==u||$!==K)&&Jh(r,N,u,K),or=!1;var se=r.memoizedState;N.state=se,go(r,u,N,h),$=r.memoizedState,T!==u||se!==$||Nt.current||or?(typeof ie=="function"&&(pu(r,l,ie,u),$=r.memoizedState),(T=or||Gh(r,l,T,u,se,$,K))?(ue||typeof N.UNSAFE_componentWillMount!="function"&&typeof N.componentWillMount!="function"||(typeof N.componentWillMount=="function"&&N.componentWillMount(),typeof N.UNSAFE_componentWillMount=="function"&&N.UNSAFE_componentWillMount()),typeof N.componentDidMount=="function"&&(r.flags|=4194308)):(typeof N.componentDidMount=="function"&&(r.flags|=4194308),r.memoizedProps=u,r.memoizedState=$),N.props=u,N.state=$,N.context=K,u=T):(typeof N.componentDidMount=="function"&&(r.flags|=4194308),u=!1)}else{N=r.stateNode,Ch(t,r),T=r.memoizedProps,K=r.type===r.elementType?T:tn(r.type,T),N.props=K,ue=r.pendingProps,se=N.context,$=l.contextType,typeof $=="object"&&$!==null?$=qt($):($=St(l)?Mr:ft.current,$=js(r,$));var pe=l.getDerivedStateFromProps;(ie=typeof pe=="function"||typeof N.getSnapshotBeforeUpdate=="function")||typeof N.UNSAFE_componentWillReceiveProps!="function"&&typeof N.componentWillReceiveProps!="function"||(T!==ue||se!==$)&&Jh(r,N,u,$),or=!1,se=r.memoizedState,N.state=se,go(r,u,N,h);var ge=r.memoizedState;T!==ue||se!==ge||Nt.current||or?(typeof pe=="function"&&(pu(r,l,pe,u),ge=r.memoizedState),(K=or||Gh(r,l,K,u,se,ge,$)||!1)?(ie||typeof N.UNSAFE_componentWillUpdate!="function"&&typeof N.componentWillUpdate!="function"||(typeof N.componentWillUpdate=="function"&&N.componentWillUpdate(u,ge,$),typeof N.UNSAFE_componentWillUpdate=="function"&&N.UNSAFE_componentWillUpdate(u,ge,$)),typeof N.componentDidUpdate=="function"&&(r.flags|=4),typeof N.getSnapshotBeforeUpdate=="function"&&(r.flags|=1024)):(typeof N.componentDidUpdate!="function"||T===t.memoizedProps&&se===t.memoizedState||(r.flags|=4),typeof N.getSnapshotBeforeUpdate!="function"||T===t.memoizedProps&&se===t.memoizedState||(r.flags|=1024),r.memoizedProps=u,r.memoizedState=ge),N.props=u,N.state=ge,N.context=$,u=K):(typeof N.componentDidUpdate!="function"||T===t.memoizedProps&&se===t.memoizedState||(r.flags|=4),typeof N.getSnapshotBeforeUpdate!="function"||T===t.memoizedProps&&se===t.memoizedState||(r.flags|=1024),u=!1)}return vu(t,r,l,u,v,h)}function vu(t,r,l,u,h,v){cp(t,r);var N=(r.flags&128)!==0;if(!u&&!N)return h&&mh(r,l,!1),$n(t,r,v);u=r.stateNode,Ry.current=r;var T=N&&typeof l.getDerivedStateFromError!="function"?null:u.render();return r.flags|=1,t!==null&&N?(r.child=Ss(r,t.child,null,v),r.child=Ss(r,null,T,v)):yt(t,r,T,v),r.memoizedState=u.state,h&&mh(r,l,!0),r.child}function dp(t){var r=t.stateNode;r.pendingContext?hh(t,r.pendingContext,r.pendingContext!==r.context):r.context&&hh(t,r.context,!1),nu(t,r.containerInfo)}function fp(t,r,l,u,h){return Ns(),Qc(h),r.flags|=256,yt(t,r,l,u),r.child}var ju={dehydrated:null,treeContext:null,retryLane:0};function wu(t){return{baseLanes:t,cachePool:null,transitions:null}}function hp(t,r,l){var u=r.pendingProps,h=Xe.current,v=!1,N=(r.flags&128)!==0,T;if((T=N)||(T=t!==null&&t.memoizedState===null?!1:(h&2)!==0),T?(v=!0,r.flags&=-129):(t===null||t.memoizedState!==null)&&(h|=1),He(Xe,h&1),t===null)return Yc(r),t=r.memoizedState,t!==null&&(t=t.dehydrated,t!==null)?((r.mode&1)===0?r.lanes=1:t.data==="$!"?r.lanes=8:r.lanes=1073741824,null):(N=u.children,t=u.fallback,v?(u=r.mode,v=r.child,N={mode:"hidden",children:N},(u&1)===0&&v!==null?(v.childLanes=0,v.pendingProps=N):v=Do(N,u,0,null),t=Fr(t,u,l,null),v.return=r,t.return=r,v.sibling=t,r.child=v,r.child.memoizedState=wu(l),r.memoizedState=ju,t):ku(r,N));if(h=t.memoizedState,h!==null&&(T=h.dehydrated,T!==null))return Ty(t,r,N,u,T,h,l);if(v){v=u.fallback,N=r.mode,h=t.child,T=h.sibling;var $={mode:"hidden",children:u.children};return(N&1)===0&&r.child!==h?(u=r.child,u.childLanes=0,u.pendingProps=$,r.deletions=null):(u=pr(h,$),u.subtreeFlags=h.subtreeFlags&14680064),T!==null?v=pr(T,v):(v=Fr(v,N,l,null),v.flags|=2),v.return=r,u.return=r,u.sibling=v,r.child=u,u=v,v=r.child,N=t.child.memoizedState,N=N===null?wu(l):{baseLanes:N.baseLanes|l,cachePool:null,transitions:N.transitions},v.memoizedState=N,v.childLanes=t.childLanes&~l,r.memoizedState=ju,u}return v=t.child,t=v.sibling,u=pr(v,{mode:"visible",children:u.children}),(r.mode&1)===0&&(u.lanes=l),u.return=r,u.sibling=null,t!==null&&(l=r.deletions,l===null?(r.deletions=[t],r.flags|=16):l.push(t)),r.child=u,r.memoizedState=null,u}function ku(t,r){return r=Do({mode:"visible",children:r},t.mode,0,null),r.return=t,t.child=r}function bo(t,r,l,u){return u!==null&&Qc(u),Ss(r,t.child,null,l),t=ku(r,r.pendingProps.children),t.flags|=2,r.memoizedState=null,t}function Ty(t,r,l,u,h,v,N){if(l)return r.flags&256?(r.flags&=-257,u=xu(Error(i(422))),bo(t,r,N,u)):r.memoizedState!==null?(r.child=t.child,r.flags|=128,null):(v=u.fallback,h=r.mode,u=Do({mode:"visible",children:u.children},h,0,null),v=Fr(v,h,N,null),v.flags|=2,u.return=r,v.return=r,u.sibling=v,r.child=u,(r.mode&1)!==0&&Ss(r,t.child,null,N),r.child.memoizedState=wu(N),r.memoizedState=ju,v);if((r.mode&1)===0)return bo(t,r,N,null);if(h.data==="$!"){if(u=h.nextSibling&&h.nextSibling.dataset,u)var T=u.dgst;return u=T,v=Error(i(419)),u=xu(v,u,void 0),bo(t,r,N,u)}if(T=(N&t.childLanes)!==0,bt||T){if(u=it,u!==null){switch(N&-N){case 4:h=2;break;case 16:h=8;break;case 64:case 128:case 256:case 512:case 1024:case 2048:case 4096:case 8192:case 16384:case 32768:case 65536:case 131072:case 262144:case 524288:case 1048576:case 2097152:case 4194304:case 8388608:case 16777216:case 33554432:case 67108864:h=32;break;case 536870912:h=268435456;break;default:h=0}h=(h&(u.suspendedLanes|N))!==0?0:h,h!==0&&h!==v.retryLane&&(v.retryLane=h,An(t,h),sn(u,t,h,-1))}return Du(),u=xu(Error(i(421))),bo(t,r,N,u)}return h.data==="$?"?(r.flags|=128,r.child=t.child,r=Uy.bind(null,t),h._reactRetry=r,null):(t=v.treeContext,At=rr(h.nextSibling),Lt=r,We=!0,en=null,t!==null&&(Vt[Wt++]=Tn,Vt[Wt++]=Ln,Vt[Wt++]=zr,Tn=t.id,Ln=t.overflow,zr=r),r=ku(r,u.children),r.flags|=4096,r)}function pp(t,r,l){t.lanes|=r;var u=t.alternate;u!==null&&(u.lanes|=r),Jc(t.return,r,l)}function Nu(t,r,l,u,h){var v=t.memoizedState;v===null?t.memoizedState={isBackwards:r,rendering:null,renderingStartTime:0,last:u,tail:l,tailMode:h}:(v.isBackwards=r,v.rendering=null,v.renderingStartTime=0,v.last=u,v.tail=l,v.tailMode=h)}function mp(t,r,l){var u=r.pendingProps,h=u.revealOrder,v=u.tail;if(yt(t,r,u.children,l),u=Xe.current,(u&2)!==0)u=u&1|2,r.flags|=128;else{if(t!==null&&(t.flags&128)!==0)e:for(t=r.child;t!==null;){if(t.tag===13)t.memoizedState!==null&&pp(t,l,r);else if(t.tag===19)pp(t,l,r);else if(t.child!==null){t.child.return=t,t=t.child;continue}if(t===r)break e;for(;t.sibling===null;){if(t.return===null||t.return===r)break e;t=t.return}t.sibling.return=t.return,t=t.sibling}u&=1}if(He(Xe,u),(r.mode&1)===0)r.memoizedState=null;else switch(h){case"forwards":for(l=r.child,h=null;l!==null;)t=l.alternate,t!==null&&yo(t)===null&&(h=l),l=l.sibling;l=h,l===null?(h=r.child,r.child=null):(h=l.sibling,l.sibling=null),Nu(r,!1,h,l,v);break;case"backwards":for(l=null,h=r.child,r.child=null;h!==null;){if(t=h.alternate,t!==null&&yo(t)===null){r.child=h;break}t=h.sibling,h.sibling=l,l=h,h=t}Nu(r,!0,l,null,v);break;case"together":Nu(r,!1,null,null,void 0);break;default:r.memoizedState=null}return r.child}function Co(t,r){(r.mode&1)===0&&t!==null&&(t.alternate=null,r.alternate=null,r.flags|=2)}function $n(t,r,l){if(t!==null&&(r.dependencies=t.dependencies),Ar|=r.lanes,(l&r.childLanes)===0)return null;if(t!==null&&r.child!==t.child)throw Error(i(153));if(r.child!==null){for(t=r.child,l=pr(t,t.pendingProps),r.child=l,l.return=r;t.sibling!==null;)t=t.sibling,l=l.sibling=pr(t,t.pendingProps),l.return=r;l.sibling=null}return r.child}function Ly(t,r,l){switch(r.tag){case 3:dp(r),Ns();break;case 5:Mh(r);break;case 1:St(r.type)&&oo(r);break;case 4:nu(r,r.stateNode.containerInfo);break;case 10:var u=r.type._context,h=r.memoizedProps.value;He(po,u._currentValue),u._currentValue=h;break;case 13:if(u=r.memoizedState,u!==null)return u.dehydrated!==null?(He(Xe,Xe.current&1),r.flags|=128,null):(l&r.child.childLanes)!==0?hp(t,r,l):(He(Xe,Xe.current&1),t=$n(t,r,l),t!==null?t.sibling:null);He(Xe,Xe.current&1);break;case 19:if(u=(l&r.childLanes)!==0,(t.flags&128)!==0){if(u)return mp(t,r,l);r.flags|=128}if(h=r.memoizedState,h!==null&&(h.rendering=null,h.tail=null,h.lastEffect=null),He(Xe,Xe.current),u)break;return null;case 22:case 23:return r.lanes=0,ap(t,r,l)}return $n(t,r,l)}var xp,Su,gp,yp;xp=function(t,r){for(var l=r.child;l!==null;){if(l.tag===5||l.tag===6)t.appendChild(l.stateNode);else if(l.tag!==4&&l.child!==null){l.child.return=l,l=l.child;continue}if(l===r)break;for(;l.sibling===null;){if(l.return===null||l.return===r)return;l=l.return}l.sibling.return=l.return,l=l.sibling}},Su=function(){},gp=function(t,r,l,u){var h=t.memoizedProps;if(h!==u){t=r.stateNode,Tr(wn.current);var v=null;switch(l){case"input":h=Ce(t,h),u=Ce(t,u),v=[];break;case"select":h=H({},h,{value:void 0}),u=H({},u,{value:void 0}),v=[];break;case"textarea":h=_n(t,h),u=_n(t,u),v=[];break;default:typeof h.onClick!="function"&&typeof u.onClick=="function"&&(t.onclick=so)}ni(l,u);var N;l=null;for(K in h)if(!u.hasOwnProperty(K)&&h.hasOwnProperty(K)&&h[K]!=null)if(K==="style"){var T=h[K];for(N in T)T.hasOwnProperty(N)&&(l||(l={}),l[N]="")}else K!=="dangerouslySetInnerHTML"&&K!=="children"&&K!=="suppressContentEditableWarning"&&K!=="suppressHydrationWarning"&&K!=="autoFocus"&&(o.hasOwnProperty(K)?v||(v=[]):(v=v||[]).push(K,null));for(K in u){var $=u[K];if(T=h!=null?h[K]:void 0,u.hasOwnProperty(K)&&$!==T&&($!=null||T!=null))if(K==="style")if(T){for(N in T)!T.hasOwnProperty(N)||$&&$.hasOwnProperty(N)||(l||(l={}),l[N]="");for(N in $)$.hasOwnProperty(N)&&T[N]!==$[N]&&(l||(l={}),l[N]=$[N])}else l||(v||(v=[]),v.push(K,l)),l=$;else K==="dangerouslySetInnerHTML"?($=$?$.__html:void 0,T=T?T.__html:void 0,$!=null&&T!==$&&(v=v||[]).push(K,$)):K==="children"?typeof $!="string"&&typeof $!="number"||(v=v||[]).push(K,""+$):K!=="suppressContentEditableWarning"&&K!=="suppressHydrationWarning"&&(o.hasOwnProperty(K)?($!=null&&K==="onScroll"&&Oe("scroll",t),v||T===$||(v=[])):(v=v||[]).push(K,$))}l&&(v=v||[]).push("style",l);var K=v;(r.updateQueue=K)&&(r.flags|=4)}},yp=function(t,r,l,u){l!==u&&(r.flags|=4)};function Fi(t,r){if(!We)switch(t.tailMode){case"hidden":r=t.tail;for(var l=null;r!==null;)r.alternate!==null&&(l=r),r=r.sibling;l===null?t.tail=null:l.sibling=null;break;case"collapsed":l=t.tail;for(var u=null;l!==null;)l.alternate!==null&&(u=l),l=l.sibling;u===null?r||t.tail===null?t.tail=null:t.tail.sibling=null:u.sibling=null}}function pt(t){var r=t.alternate!==null&&t.alternate.child===t.child,l=0,u=0;if(r)for(var h=t.child;h!==null;)l|=h.lanes|h.childLanes,u|=h.subtreeFlags&14680064,u|=h.flags&14680064,h.return=t,h=h.sibling;else for(h=t.child;h!==null;)l|=h.lanes|h.childLanes,u|=h.subtreeFlags,u|=h.flags,h.return=t,h=h.sibling;return t.subtreeFlags|=u,t.childLanes=l,r}function Ay(t,r,l){var u=r.pendingProps;switch(Uc(r),r.tag){case 2:case 16:case 15:case 0:case 11:case 7:case 8:case 12:case 9:case 14:return pt(r),null;case 1:return St(r.type)&&lo(),pt(r),null;case 3:return u=r.stateNode,Es(),Be(Nt),Be(ft),iu(),u.pendingContext&&(u.context=u.pendingContext,u.pendingContext=null),(t===null||t.child===null)&&(fo(r)?r.flags|=4:t===null||t.memoizedState.isDehydrated&&(r.flags&256)===0||(r.flags|=1024,en!==null&&(Au(en),en=null))),Su(t,r),pt(r),null;case 5:ru(r);var h=Tr(Li.current);if(l=r.type,t!==null&&r.stateNode!=null)gp(t,r,l,u,h),t.ref!==r.ref&&(r.flags|=512,r.flags|=2097152);else{if(!u){if(r.stateNode===null)throw Error(i(166));return pt(r),null}if(t=Tr(wn.current),fo(r)){u=r.stateNode,l=r.type;var v=r.memoizedProps;switch(u[jn]=r,u[Mi]=v,t=(r.mode&1)!==0,l){case"dialog":Oe("cancel",u),Oe("close",u);break;case"iframe":case"object":case"embed":Oe("load",u);break;case"video":case"audio":for(h=0;h<Ci.length;h++)Oe(Ci[h],u);break;case"source":Oe("error",u);break;case"img":case"image":case"link":Oe("error",u),Oe("load",u);break;case"details":Oe("toggle",u);break;case"input":_e(u,v),Oe("invalid",u);break;case"select":u._wrapperState={wasMultiple:!!v.multiple},Oe("invalid",u);break;case"textarea":gn(u,v),Oe("invalid",u)}ni(l,v),h=null;for(var N in v)if(v.hasOwnProperty(N)){var T=v[N];N==="children"?typeof T=="string"?u.textContent!==T&&(v.suppressHydrationWarning!==!0&&ro(u.textContent,T,t),h=["children",T]):typeof T=="number"&&u.textContent!==""+T&&(v.suppressHydrationWarning!==!0&&ro(u.textContent,T,t),h=["children",""+T]):o.hasOwnProperty(N)&&T!=null&&N==="onScroll"&&Oe("scroll",u)}switch(l){case"input":ke(u),gt(u,v,!0);break;case"textarea":ke(u),kt(u);break;case"select":case"option":break;default:typeof v.onClick=="function"&&(u.onclick=so)}u=h,r.updateQueue=u,u!==null&&(r.flags|=4)}else{N=h.nodeType===9?h:h.ownerDocument,t==="http://www.w3.org/1999/xhtml"&&(t=Ot(l)),t==="http://www.w3.org/1999/xhtml"?l==="script"?(t=N.createElement("div"),t.innerHTML="<script><\/script>",t=t.removeChild(t.firstChild)):typeof u.is=="string"?t=N.createElement(l,{is:u.is}):(t=N.createElement(l),l==="select"&&(N=t,u.multiple?N.multiple=!0:u.size&&(N.size=u.size))):t=N.createElementNS(t,l),t[jn]=r,t[Mi]=u,xp(t,r,!1,!1),r.stateNode=t;e:{switch(N=ri(l,u),l){case"dialog":Oe("cancel",t),Oe("close",t),h=u;break;case"iframe":case"object":case"embed":Oe("load",t),h=u;break;case"video":case"audio":for(h=0;h<Ci.length;h++)Oe(Ci[h],t);h=u;break;case"source":Oe("error",t),h=u;break;case"img":case"image":case"link":Oe("error",t),Oe("load",t),h=u;break;case"details":Oe("toggle",t),h=u;break;case"input":_e(t,u),h=Ce(t,u),Oe("invalid",t);break;case"option":h=u;break;case"select":t._wrapperState={wasMultiple:!!u.multiple},h=H({},u,{value:void 0}),Oe("invalid",t);break;case"textarea":gn(t,u),h=_n(t,u),Oe("invalid",t);break;default:h=u}ni(l,h),T=h;for(v in T)if(T.hasOwnProperty(v)){var $=T[v];v==="style"?_l(t,$):v==="dangerouslySetInnerHTML"?($=$?$.__html:void 0,$!=null&&rs(t,$)):v==="children"?typeof $=="string"?(l!=="textarea"||$!=="")&&Mn(t,$):typeof $=="number"&&Mn(t,""+$):v!=="suppressContentEditableWarning"&&v!=="suppressHydrationWarning"&&v!=="autoFocus"&&(o.hasOwnProperty(v)?$!=null&&v==="onScroll"&&Oe("scroll",t):$!=null&&S(t,v,$,N))}switch(l){case"input":ke(t),gt(t,u,!1);break;case"textarea":ke(t),kt(t);break;case"option":u.value!=null&&t.setAttribute("value",""+Q(u.value));break;case"select":t.multiple=!!u.multiple,v=u.value,v!=null?dt(t,!!u.multiple,v,!1):u.defaultValue!=null&&dt(t,!!u.multiple,u.defaultValue,!0);break;default:typeof h.onClick=="function"&&(t.onclick=so)}switch(l){case"button":case"input":case"select":case"textarea":u=!!u.autoFocus;break e;case"img":u=!0;break e;default:u=!1}}u&&(r.flags|=4)}r.ref!==null&&(r.flags|=512,r.flags|=2097152)}return pt(r),null;case 6:if(t&&r.stateNode!=null)yp(t,r,t.memoizedProps,u);else{if(typeof u!="string"&&r.stateNode===null)throw Error(i(166));if(l=Tr(Li.current),Tr(wn.current),fo(r)){if(u=r.stateNode,l=r.memoizedProps,u[jn]=r,(v=u.nodeValue!==l)&&(t=Lt,t!==null))switch(t.tag){case 3:ro(u.nodeValue,l,(t.mode&1)!==0);break;case 5:t.memoizedProps.suppressHydrationWarning!==!0&&ro(u.nodeValue,l,(t.mode&1)!==0)}v&&(r.flags|=4)}else u=(l.nodeType===9?l:l.ownerDocument).createTextNode(u),u[jn]=r,r.stateNode=u}return pt(r),null;case 13:if(Be(Xe),u=r.memoizedState,t===null||t.memoizedState!==null&&t.memoizedState.dehydrated!==null){if(We&&At!==null&&(r.mode&1)!==0&&(r.flags&128)===0)wh(),Ns(),r.flags|=98560,v=!1;else if(v=fo(r),u!==null&&u.dehydrated!==null){if(t===null){if(!v)throw Error(i(318));if(v=r.memoizedState,v=v!==null?v.dehydrated:null,!v)throw Error(i(317));v[jn]=r}else Ns(),(r.flags&128)===0&&(r.memoizedState=null),r.flags|=4;pt(r),v=!1}else en!==null&&(Au(en),en=null),v=!0;if(!v)return r.flags&65536?r:null}return(r.flags&128)!==0?(r.lanes=l,r):(u=u!==null,u!==(t!==null&&t.memoizedState!==null)&&u&&(r.child.flags|=8192,(r.mode&1)!==0&&(t===null||(Xe.current&1)!==0?nt===0&&(nt=3):Du())),r.updateQueue!==null&&(r.flags|=4),pt(r),null);case 4:return Es(),Su(t,r),t===null&&Ei(r.stateNode.containerInfo),pt(r),null;case 10:return Zc(r.type._context),pt(r),null;case 17:return St(r.type)&&lo(),pt(r),null;case 19:if(Be(Xe),v=r.memoizedState,v===null)return pt(r),null;if(u=(r.flags&128)!==0,N=v.rendering,N===null)if(u)Fi(v,!1);else{if(nt!==0||t!==null&&(t.flags&128)!==0)for(t=r.child;t!==null;){if(N=yo(t),N!==null){for(r.flags|=128,Fi(v,!1),u=N.updateQueue,u!==null&&(r.updateQueue=u,r.flags|=4),r.subtreeFlags=0,u=l,l=r.child;l!==null;)v=l,t=u,v.flags&=14680066,N=v.alternate,N===null?(v.childLanes=0,v.lanes=t,v.child=null,v.subtreeFlags=0,v.memoizedProps=null,v.memoizedState=null,v.updateQueue=null,v.dependencies=null,v.stateNode=null):(v.childLanes=N.childLanes,v.lanes=N.lanes,v.child=N.child,v.subtreeFlags=0,v.deletions=null,v.memoizedProps=N.memoizedProps,v.memoizedState=N.memoizedState,v.updateQueue=N.updateQueue,v.type=N.type,t=N.dependencies,v.dependencies=t===null?null:{lanes:t.lanes,firstContext:t.firstContext}),l=l.sibling;return He(Xe,Xe.current&1|2),r.child}t=t.sibling}v.tail!==null&&Ue()>Ps&&(r.flags|=128,u=!0,Fi(v,!1),r.lanes=4194304)}else{if(!u)if(t=yo(N),t!==null){if(r.flags|=128,u=!0,l=t.updateQueue,l!==null&&(r.updateQueue=l,r.flags|=4),Fi(v,!0),v.tail===null&&v.tailMode==="hidden"&&!N.alternate&&!We)return pt(r),null}else 2*Ue()-v.renderingStartTime>Ps&&l!==1073741824&&(r.flags|=128,u=!0,Fi(v,!1),r.lanes=4194304);v.isBackwards?(N.sibling=r.child,r.child=N):(l=v.last,l!==null?l.sibling=N:r.child=N,v.last=N)}return v.tail!==null?(r=v.tail,v.rendering=r,v.tail=r.sibling,v.renderingStartTime=Ue(),r.sibling=null,l=Xe.current,He(Xe,u?l&1|2:l&1),r):(pt(r),null);case 22:case 23:return $u(),u=r.memoizedState!==null,t!==null&&t.memoizedState!==null!==u&&(r.flags|=8192),u&&(r.mode&1)!==0?(It&1073741824)!==0&&(pt(r),r.subtreeFlags&6&&(r.flags|=8192)):pt(r),null;case 24:return null;case 25:return null}throw Error(i(156,r.tag))}function Iy(t,r){switch(Uc(r),r.tag){case 1:return St(r.type)&&lo(),t=r.flags,t&65536?(r.flags=t&-65537|128,r):null;case 3:return Es(),Be(Nt),Be(ft),iu(),t=r.flags,(t&65536)!==0&&(t&128)===0?(r.flags=t&-65537|128,r):null;case 5:return ru(r),null;case 13:if(Be(Xe),t=r.memoizedState,t!==null&&t.dehydrated!==null){if(r.alternate===null)throw Error(i(340));Ns()}return t=r.flags,t&65536?(r.flags=t&-65537|128,r):null;case 19:return Be(Xe),null;case 4:return Es(),null;case 10:return Zc(r.type._context),null;case 22:case 23:return $u(),null;case 24:return null;default:return null}}var Eo=!1,mt=!1,$y=typeof WeakSet=="function"?WeakSet:Set,me=null;function Ms(t,r){var l=t.ref;if(l!==null)if(typeof l=="function")try{l(null)}catch(u){Ke(t,r,u)}else l.current=null}function bu(t,r,l){try{l()}catch(u){Ke(t,r,u)}}var vp=!1;function Dy(t,r){if($c=Ul,t=Gf(),Mc(t)){if("selectionStart"in t)var l={start:t.selectionStart,end:t.selectionEnd};else e:{l=(l=t.ownerDocument)&&l.defaultView||window;var u=l.getSelection&&l.getSelection();if(u&&u.rangeCount!==0){l=u.anchorNode;var h=u.anchorOffset,v=u.focusNode;u=u.focusOffset;try{l.nodeType,v.nodeType}catch{l=null;break e}var N=0,T=-1,$=-1,K=0,ie=0,ue=t,se=null;t:for(;;){for(var pe;ue!==l||h!==0&&ue.nodeType!==3||(T=N+h),ue!==v||u!==0&&ue.nodeType!==3||($=N+u),ue.nodeType===3&&(N+=ue.nodeValue.length),(pe=ue.firstChild)!==null;)se=ue,ue=pe;for(;;){if(ue===t)break t;if(se===l&&++K===h&&(T=N),se===v&&++ie===u&&($=N),(pe=ue.nextSibling)!==null)break;ue=se,se=ue.parentNode}ue=pe}l=T===-1||$===-1?null:{start:T,end:$}}else l=null}l=l||{start:0,end:0}}else l=null;for(Dc={focusedElem:t,selectionRange:l},Ul=!1,me=r;me!==null;)if(r=me,t=r.child,(r.subtreeFlags&1028)!==0&&t!==null)t.return=r,me=t;else for(;me!==null;){r=me;try{var ge=r.alternate;if((r.flags&1024)!==0)switch(r.tag){case 0:case 11:case 15:break;case 1:if(ge!==null){var ye=ge.memoizedProps,Ge=ge.memoizedState,X=r.stateNode,B=X.getSnapshotBeforeUpdate(r.elementType===r.type?ye:tn(r.type,ye),Ge);X.__reactInternalSnapshotBeforeUpdate=B}break;case 3:var Y=r.stateNode.containerInfo;Y.nodeType===1?Y.textContent="":Y.nodeType===9&&Y.documentElement&&Y.removeChild(Y.documentElement);break;case 5:case 6:case 4:case 17:break;default:throw Error(i(163))}}catch(fe){Ke(r,r.return,fe)}if(t=r.sibling,t!==null){t.return=r.return,me=t;break}me=r.return}return ge=vp,vp=!1,ge}function Hi(t,r,l){var u=r.updateQueue;if(u=u!==null?u.lastEffect:null,u!==null){var h=u=u.next;do{if((h.tag&t)===t){var v=h.destroy;h.destroy=void 0,v!==void 0&&bu(r,l,v)}h=h.next}while(h!==u)}}function _o(t,r){if(r=r.updateQueue,r=r!==null?r.lastEffect:null,r!==null){var l=r=r.next;do{if((l.tag&t)===t){var u=l.create;l.destroy=u()}l=l.next}while(l!==r)}}function Cu(t){var r=t.ref;if(r!==null){var l=t.stateNode;switch(t.tag){case 5:t=l;break;default:t=l}typeof r=="function"?r(t):r.current=t}}function jp(t){var r=t.alternate;r!==null&&(t.alternate=null,jp(r)),t.child=null,t.deletions=null,t.sibling=null,t.tag===5&&(r=t.stateNode,r!==null&&(delete r[jn],delete r[Mi],delete r[Bc],delete r[jy],delete r[wy])),t.stateNode=null,t.return=null,t.dependencies=null,t.memoizedProps=null,t.memoizedState=null,t.pendingProps=null,t.stateNode=null,t.updateQueue=null}function wp(t){return t.tag===5||t.tag===3||t.tag===4}function kp(t){e:for(;;){for(;t.sibling===null;){if(t.return===null||wp(t.return))return null;t=t.return}for(t.sibling.return=t.return,t=t.sibling;t.tag!==5&&t.tag!==6&&t.tag!==18;){if(t.flags&2||t.child===null||t.tag===4)continue e;t.child.return=t,t=t.child}if(!(t.flags&2))return t.stateNode}}function Eu(t,r,l){var u=t.tag;if(u===5||u===6)t=t.stateNode,r?l.nodeType===8?l.parentNode.insertBefore(t,r):l.insertBefore(t,r):(l.nodeType===8?(r=l.parentNode,r.insertBefore(t,l)):(r=l,r.appendChild(t)),l=l._reactRootContainer,l!=null||r.onclick!==null||(r.onclick=so));else if(u!==4&&(t=t.child,t!==null))for(Eu(t,r,l),t=t.sibling;t!==null;)Eu(t,r,l),t=t.sibling}function _u(t,r,l){var u=t.tag;if(u===5||u===6)t=t.stateNode,r?l.insertBefore(t,r):l.appendChild(t);else if(u!==4&&(t=t.child,t!==null))for(_u(t,r,l),t=t.sibling;t!==null;)_u(t,r,l),t=t.sibling}var at=null,nn=!1;function cr(t,r,l){for(l=l.child;l!==null;)Np(t,r,l),l=l.sibling}function Np(t,r,l){if(Pt&&typeof Pt.onCommitFiberUnmount=="function")try{Pt.onCommitFiberUnmount(os,l)}catch{}switch(l.tag){case 5:mt||Ms(l,r);case 6:var u=at,h=nn;at=null,cr(t,r,l),at=u,nn=h,at!==null&&(nn?(t=at,l=l.stateNode,t.nodeType===8?t.parentNode.removeChild(l):t.removeChild(l)):at.removeChild(l.stateNode));break;case 18:at!==null&&(nn?(t=at,l=l.stateNode,t.nodeType===8?Oc(t.parentNode,l):t.nodeType===1&&Oc(t,l),yi(t)):Oc(at,l.stateNode));break;case 4:u=at,h=nn,at=l.stateNode.containerInfo,nn=!0,cr(t,r,l),at=u,nn=h;break;case 0:case 11:case 14:case 15:if(!mt&&(u=l.updateQueue,u!==null&&(u=u.lastEffect,u!==null))){h=u=u.next;do{var v=h,N=v.destroy;v=v.tag,N!==void 0&&((v&2)!==0||(v&4)!==0)&&bu(l,r,N),h=h.next}while(h!==u)}cr(t,r,l);break;case 1:if(!mt&&(Ms(l,r),u=l.stateNode,typeof u.componentWillUnmount=="function"))try{u.props=l.memoizedProps,u.state=l.memoizedState,u.componentWillUnmount()}catch(T){Ke(l,r,T)}cr(t,r,l);break;case 21:cr(t,r,l);break;case 22:l.mode&1?(mt=(u=mt)||l.memoizedState!==null,cr(t,r,l),mt=u):cr(t,r,l);break;default:cr(t,r,l)}}function Sp(t){var r=t.updateQueue;if(r!==null){t.updateQueue=null;var l=t.stateNode;l===null&&(l=t.stateNode=new $y),r.forEach(function(u){var h=Xy.bind(null,t,u);l.has(u)||(l.add(u),u.then(h,h))})}}function rn(t,r){var l=r.deletions;if(l!==null)for(var u=0;u<l.length;u++){var h=l[u];try{var v=t,N=r,T=N;e:for(;T!==null;){switch(T.tag){case 5:at=T.stateNode,nn=!1;break e;case 3:at=T.stateNode.containerInfo,nn=!0;break e;case 4:at=T.stateNode.containerInfo,nn=!0;break e}T=T.return}if(at===null)throw Error(i(160));Np(v,N,h),at=null,nn=!1;var $=h.alternate;$!==null&&($.return=null),h.return=null}catch(K){Ke(h,r,K)}}if(r.subtreeFlags&12854)for(r=r.child;r!==null;)bp(r,t),r=r.sibling}function bp(t,r){var l=t.alternate,u=t.flags;switch(t.tag){case 0:case 11:case 14:case 15:if(rn(r,t),Nn(t),u&4){try{Hi(3,t,t.return),_o(3,t)}catch(ye){Ke(t,t.return,ye)}try{Hi(5,t,t.return)}catch(ye){Ke(t,t.return,ye)}}break;case 1:rn(r,t),Nn(t),u&512&&l!==null&&Ms(l,l.return);break;case 5:if(rn(r,t),Nn(t),u&512&&l!==null&&Ms(l,l.return),t.flags&32){var h=t.stateNode;try{Mn(h,"")}catch(ye){Ke(t,t.return,ye)}}if(u&4&&(h=t.stateNode,h!=null)){var v=t.memoizedProps,N=l!==null?l.memoizedProps:v,T=t.type,$=t.updateQueue;if(t.updateQueue=null,$!==null)try{T==="input"&&v.type==="radio"&&v.name!=null&&ze(h,v),ri(T,N);var K=ri(T,v);for(N=0;N<$.length;N+=2){var ie=$[N],ue=$[N+1];ie==="style"?_l(h,ue):ie==="dangerouslySetInnerHTML"?rs(h,ue):ie==="children"?Mn(h,ue):S(h,ie,ue,K)}switch(T){case"input":$e(h,v);break;case"textarea":yn(h,v);break;case"select":var se=h._wrapperState.wasMultiple;h._wrapperState.wasMultiple=!!v.multiple;var pe=v.value;pe!=null?dt(h,!!v.multiple,pe,!1):se!==!!v.multiple&&(v.defaultValue!=null?dt(h,!!v.multiple,v.defaultValue,!0):dt(h,!!v.multiple,v.multiple?[]:"",!1))}h[Mi]=v}catch(ye){Ke(t,t.return,ye)}}break;case 6:if(rn(r,t),Nn(t),u&4){if(t.stateNode===null)throw Error(i(162));h=t.stateNode,v=t.memoizedProps;try{h.nodeValue=v}catch(ye){Ke(t,t.return,ye)}}break;case 3:if(rn(r,t),Nn(t),u&4&&l!==null&&l.memoizedState.isDehydrated)try{yi(r.containerInfo)}catch(ye){Ke(t,t.return,ye)}break;case 4:rn(r,t),Nn(t);break;case 13:rn(r,t),Nn(t),h=t.child,h.flags&8192&&(v=h.memoizedState!==null,h.stateNode.isHidden=v,!v||h.alternate!==null&&h.alternate.memoizedState!==null||(Pu=Ue())),u&4&&Sp(t);break;case 22:if(ie=l!==null&&l.memoizedState!==null,t.mode&1?(mt=(K=mt)||ie,rn(r,t),mt=K):rn(r,t),Nn(t),u&8192){if(K=t.memoizedState!==null,(t.stateNode.isHidden=K)&&!ie&&(t.mode&1)!==0)for(me=t,ie=t.child;ie!==null;){for(ue=me=ie;me!==null;){switch(se=me,pe=se.child,se.tag){case 0:case 11:case 14:case 15:Hi(4,se,se.return);break;case 1:Ms(se,se.return);var ge=se.stateNode;if(typeof ge.componentWillUnmount=="function"){u=se,l=se.return;try{r=u,ge.props=r.memoizedProps,ge.state=r.memoizedState,ge.componentWillUnmount()}catch(ye){Ke(u,l,ye)}}break;case 5:Ms(se,se.return);break;case 22:if(se.memoizedState!==null){_p(ue);continue}}pe!==null?(pe.return=se,me=pe):_p(ue)}ie=ie.sibling}e:for(ie=null,ue=t;;){if(ue.tag===5){if(ie===null){ie=ue;try{h=ue.stateNode,K?(v=h.style,typeof v.setProperty=="function"?v.setProperty("display","none","important"):v.display="none"):(T=ue.stateNode,$=ue.memoizedProps.style,N=$!=null&&$.hasOwnProperty("display")?$.display:null,T.style.display=El("display",N))}catch(ye){Ke(t,t.return,ye)}}}else if(ue.tag===6){if(ie===null)try{ue.stateNode.nodeValue=K?"":ue.memoizedProps}catch(ye){Ke(t,t.return,ye)}}else if((ue.tag!==22&&ue.tag!==23||ue.memoizedState===null||ue===t)&&ue.child!==null){ue.child.return=ue,ue=ue.child;continue}if(ue===t)break e;for(;ue.sibling===null;){if(ue.return===null||ue.return===t)break e;ie===ue&&(ie=null),ue=ue.return}ie===ue&&(ie=null),ue.sibling.return=ue.return,ue=ue.sibling}}break;case 19:rn(r,t),Nn(t),u&4&&Sp(t);break;case 21:break;default:rn(r,t),Nn(t)}}function Nn(t){var r=t.flags;if(r&2){try{e:{for(var l=t.return;l!==null;){if(wp(l)){var u=l;break e}l=l.return}throw Error(i(160))}switch(u.tag){case 5:var h=u.stateNode;u.flags&32&&(Mn(h,""),u.flags&=-33);var v=kp(t);_u(t,v,h);break;case 3:case 4:var N=u.stateNode.containerInfo,T=kp(t);Eu(t,T,N);break;default:throw Error(i(161))}}catch($){Ke(t,t.return,$)}t.flags&=-3}r&4096&&(t.flags&=-4097)}function Fy(t,r,l){me=t,Cp(t)}function Cp(t,r,l){for(var u=(t.mode&1)!==0;me!==null;){var h=me,v=h.child;if(h.tag===22&&u){var N=h.memoizedState!==null||Eo;if(!N){var T=h.alternate,$=T!==null&&T.memoizedState!==null||mt;T=Eo;var K=mt;if(Eo=N,(mt=$)&&!K)for(me=h;me!==null;)N=me,$=N.child,N.tag===22&&N.memoizedState!==null?Mp(h):$!==null?($.return=N,me=$):Mp(h);for(;v!==null;)me=v,Cp(v),v=v.sibling;me=h,Eo=T,mt=K}Ep(t)}else(h.subtreeFlags&8772)!==0&&v!==null?(v.return=h,me=v):Ep(t)}}function Ep(t){for(;me!==null;){var r=me;if((r.flags&8772)!==0){var l=r.alternate;try{if((r.flags&8772)!==0)switch(r.tag){case 0:case 11:case 15:mt||_o(5,r);break;case 1:var u=r.stateNode;if(r.flags&4&&!mt)if(l===null)u.componentDidMount();else{var h=r.elementType===r.type?l.memoizedProps:tn(r.type,l.memoizedProps);u.componentDidUpdate(h,l.memoizedState,u.__reactInternalSnapshotBeforeUpdate)}var v=r.updateQueue;v!==null&&_h(r,v,u);break;case 3:var N=r.updateQueue;if(N!==null){if(l=null,r.child!==null)switch(r.child.tag){case 5:l=r.child.stateNode;break;case 1:l=r.child.stateNode}_h(r,N,l)}break;case 5:var T=r.stateNode;if(l===null&&r.flags&4){l=T;var $=r.memoizedProps;switch(r.type){case"button":case"input":case"select":case"textarea":$.autoFocus&&l.focus();break;case"img":$.src&&(l.src=$.src)}}break;case 6:break;case 4:break;case 12:break;case 13:if(r.memoizedState===null){var K=r.alternate;if(K!==null){var ie=K.memoizedState;if(ie!==null){var ue=ie.dehydrated;ue!==null&&yi(ue)}}}break;case 19:case 17:case 21:case 22:case 23:case 25:break;default:throw Error(i(163))}mt||r.flags&512&&Cu(r)}catch(se){Ke(r,r.return,se)}}if(r===t){me=null;break}if(l=r.sibling,l!==null){l.return=r.return,me=l;break}me=r.return}}function _p(t){for(;me!==null;){var r=me;if(r===t){me=null;break}var l=r.sibling;if(l!==null){l.return=r.return,me=l;break}me=r.return}}function Mp(t){for(;me!==null;){var r=me;try{switch(r.tag){case 0:case 11:case 15:var l=r.return;try{_o(4,r)}catch($){Ke(r,l,$)}break;case 1:var u=r.stateNode;if(typeof u.componentDidMount=="function"){var h=r.return;try{u.componentDidMount()}catch($){Ke(r,h,$)}}var v=r.return;try{Cu(r)}catch($){Ke(r,v,$)}break;case 5:var N=r.return;try{Cu(r)}catch($){Ke(r,N,$)}}}catch($){Ke(r,r.return,$)}if(r===t){me=null;break}var T=r.sibling;if(T!==null){T.return=r.return,me=T;break}me=r.return}}var Hy=Math.ceil,Mo=z.ReactCurrentDispatcher,Mu=z.ReactCurrentOwner,Xt=z.ReactCurrentBatchConfig,Re=0,it=null,Ze=null,ct=0,It=0,zs=sr(0),nt=0,Oi=null,Ar=0,zo=0,zu=0,Bi=null,Ct=null,Pu=0,Ps=1/0,Dn=null,Po=!1,Ru=null,ur=null,Ro=!1,dr=null,To=0,Vi=0,Tu=null,Lo=-1,Ao=0;function vt(){return(Re&6)!==0?Ue():Lo!==-1?Lo:Lo=Ue()}function fr(t){return(t.mode&1)===0?1:(Re&2)!==0&&ct!==0?ct&-ct:Ny.transition!==null?(Ao===0&&(Ao=Vl()),Ao):(t=Fe,t!==0||(t=window.event,t=t===void 0?16:Pf(t.type)),t)}function sn(t,r,l,u){if(50<Vi)throw Vi=0,Tu=null,Error(i(185));Er(t,l,u),((Re&2)===0||t!==it)&&(t===it&&((Re&2)===0&&(zo|=l),nt===4&&hr(t,ct)),Et(t,u),l===1&&Re===0&&(r.mode&1)===0&&(Ps=Ue()+500,ao&&lr()))}function Et(t,r){var l=t.callbackNode;Bl(t,r);var u=zn(t,t===it?ct:0);if(u===0)l!==null&&Dl(l),t.callbackNode=null,t.callbackPriority=0;else if(r=u&-u,t.callbackPriority!==r){if(l!=null&&Dl(l),r===1)t.tag===0?ky(Pp.bind(null,t)):xh(Pp.bind(null,t)),yy(function(){(Re&6)===0&&lr()}),l=null;else{switch(Nf(u)){case 1:l=fi;break;case 4:l=Hl;break;case 16:l=ls;break;case 536870912:l=Ol;break;default:l=ls}l=Fp(l,zp.bind(null,t))}t.callbackPriority=r,t.callbackNode=l}}function zp(t,r){if(Lo=-1,Ao=0,(Re&6)!==0)throw Error(i(327));var l=t.callbackNode;if(Rs()&&t.callbackNode!==l)return null;var u=zn(t,t===it?ct:0);if(u===0)return null;if((u&30)!==0||(u&t.expiredLanes)!==0||r)r=Io(t,u);else{r=u;var h=Re;Re|=2;var v=Tp();(it!==t||ct!==r)&&(Dn=null,Ps=Ue()+500,$r(t,r));do try{Vy();break}catch(T){Rp(t,T)}while(!0);Gc(),Mo.current=v,Re=h,Ze!==null?r=0:(it=null,ct=0,r=nt)}if(r!==0){if(r===2&&(h=hi(t),h!==0&&(u=h,r=Lu(t,h))),r===1)throw l=Oi,$r(t,0),hr(t,u),Et(t,Ue()),l;if(r===6)hr(t,u);else{if(h=t.current.alternate,(u&30)===0&&!Oy(h)&&(r=Io(t,u),r===2&&(v=hi(t),v!==0&&(u=v,r=Lu(t,v))),r===1))throw l=Oi,$r(t,0),hr(t,u),Et(t,Ue()),l;switch(t.finishedWork=h,t.finishedLanes=u,r){case 0:case 1:throw Error(i(345));case 2:Dr(t,Ct,Dn);break;case 3:if(hr(t,u),(u&130023424)===u&&(r=Pu+500-Ue(),10<r)){if(zn(t,0)!==0)break;if(h=t.suspendedLanes,(h&u)!==u){vt(),t.pingedLanes|=t.suspendedLanes&h;break}t.timeoutHandle=Hc(Dr.bind(null,t,Ct,Dn),r);break}Dr(t,Ct,Dn);break;case 4:if(hr(t,u),(u&4194240)===u)break;for(r=t.eventTimes,h=-1;0<u;){var N=31-Rt(u);v=1<<N,N=r[N],N>h&&(h=N),u&=~v}if(u=h,u=Ue()-u,u=(120>u?120:480>u?480:1080>u?1080:1920>u?1920:3e3>u?3e3:4320>u?4320:1960*Hy(u/1960))-u,10<u){t.timeoutHandle=Hc(Dr.bind(null,t,Ct,Dn),u);break}Dr(t,Ct,Dn);break;case 5:Dr(t,Ct,Dn);break;default:throw Error(i(329))}}}return Et(t,Ue()),t.callbackNode===l?zp.bind(null,t):null}function Lu(t,r){var l=Bi;return t.current.memoizedState.isDehydrated&&($r(t,r).flags|=256),t=Io(t,r),t!==2&&(r=Ct,Ct=l,r!==null&&Au(r)),t}function Au(t){Ct===null?Ct=t:Ct.push.apply(Ct,t)}function Oy(t){for(var r=t;;){if(r.flags&16384){var l=r.updateQueue;if(l!==null&&(l=l.stores,l!==null))for(var u=0;u<l.length;u++){var h=l[u],v=h.getSnapshot;h=h.value;try{if(!Jt(v(),h))return!1}catch{return!1}}}if(l=r.child,r.subtreeFlags&16384&&l!==null)l.return=r,r=l;else{if(r===t)break;for(;r.sibling===null;){if(r.return===null||r.return===t)return!0;r=r.return}r.sibling.return=r.return,r=r.sibling}}return!0}function hr(t,r){for(r&=~zu,r&=~zo,t.suspendedLanes|=r,t.pingedLanes&=~r,t=t.expirationTimes;0<r;){var l=31-Rt(r),u=1<<l;t[l]=-1,r&=~u}}function Pp(t){if((Re&6)!==0)throw Error(i(327));Rs();var r=zn(t,0);if((r&1)===0)return Et(t,Ue()),null;var l=Io(t,r);if(t.tag!==0&&l===2){var u=hi(t);u!==0&&(r=u,l=Lu(t,u))}if(l===1)throw l=Oi,$r(t,0),hr(t,r),Et(t,Ue()),l;if(l===6)throw Error(i(345));return t.finishedWork=t.current.alternate,t.finishedLanes=r,Dr(t,Ct,Dn),Et(t,Ue()),null}function Iu(t,r){var l=Re;Re|=1;try{return t(r)}finally{Re=l,Re===0&&(Ps=Ue()+500,ao&&lr())}}function Ir(t){dr!==null&&dr.tag===0&&(Re&6)===0&&Rs();var r=Re;Re|=1;var l=Xt.transition,u=Fe;try{if(Xt.transition=null,Fe=1,t)return t()}finally{Fe=u,Xt.transition=l,Re=r,(Re&6)===0&&lr()}}function $u(){It=zs.current,Be(zs)}function $r(t,r){t.finishedWork=null,t.finishedLanes=0;var l=t.timeoutHandle;if(l!==-1&&(t.timeoutHandle=-1,gy(l)),Ze!==null)for(l=Ze.return;l!==null;){var u=l;switch(Uc(u),u.tag){case 1:u=u.type.childContextTypes,u!=null&&lo();break;case 3:Es(),Be(Nt),Be(ft),iu();break;case 5:ru(u);break;case 4:Es();break;case 13:Be(Xe);break;case 19:Be(Xe);break;case 10:Zc(u.type._context);break;case 22:case 23:$u()}l=l.return}if(it=t,Ze=t=pr(t.current,null),ct=It=r,nt=0,Oi=null,zu=zo=Ar=0,Ct=Bi=null,Rr!==null){for(r=0;r<Rr.length;r++)if(l=Rr[r],u=l.interleaved,u!==null){l.interleaved=null;var h=u.next,v=l.pending;if(v!==null){var N=v.next;v.next=h,u.next=N}l.pending=u}Rr=null}return t}function Rp(t,r){do{var l=Ze;try{if(Gc(),vo.current=No,jo){for(var u=Ye.memoizedState;u!==null;){var h=u.queue;h!==null&&(h.pending=null),u=u.next}jo=!1}if(Lr=0,st=tt=Ye=null,Ai=!1,Ii=0,Mu.current=null,l===null||l.return===null){nt=1,Oi=r,Ze=null;break}e:{var v=t,N=l.return,T=l,$=r;if(r=ct,T.flags|=32768,$!==null&&typeof $=="object"&&typeof $.then=="function"){var K=$,ie=T,ue=ie.tag;if((ie.mode&1)===0&&(ue===0||ue===11||ue===15)){var se=ie.alternate;se?(ie.updateQueue=se.updateQueue,ie.memoizedState=se.memoizedState,ie.lanes=se.lanes):(ie.updateQueue=null,ie.memoizedState=null)}var pe=rp(N);if(pe!==null){pe.flags&=-257,sp(pe,N,T,v,r),pe.mode&1&&np(v,K,r),r=pe,$=K;var ge=r.updateQueue;if(ge===null){var ye=new Set;ye.add($),r.updateQueue=ye}else ge.add($);break e}else{if((r&1)===0){np(v,K,r),Du();break e}$=Error(i(426))}}else if(We&&T.mode&1){var Ge=rp(N);if(Ge!==null){(Ge.flags&65536)===0&&(Ge.flags|=256),sp(Ge,N,T,v,r),Qc(_s($,T));break e}}v=$=_s($,T),nt!==4&&(nt=2),Bi===null?Bi=[v]:Bi.push(v),v=N;do{switch(v.tag){case 3:v.flags|=65536,r&=-r,v.lanes|=r;var X=ep(v,$,r);Eh(v,X);break e;case 1:T=$;var B=v.type,Y=v.stateNode;if((v.flags&128)===0&&(typeof B.getDerivedStateFromError=="function"||Y!==null&&typeof Y.componentDidCatch=="function"&&(ur===null||!ur.has(Y)))){v.flags|=65536,r&=-r,v.lanes|=r;var fe=tp(v,T,r);Eh(v,fe);break e}}v=v.return}while(v!==null)}Ap(l)}catch(ve){r=ve,Ze===l&&l!==null&&(Ze=l=l.return);continue}break}while(!0)}function Tp(){var t=Mo.current;return Mo.current=No,t===null?No:t}function Du(){(nt===0||nt===3||nt===2)&&(nt=4),it===null||(Ar&268435455)===0&&(zo&268435455)===0||hr(it,ct)}function Io(t,r){var l=Re;Re|=2;var u=Tp();(it!==t||ct!==r)&&(Dn=null,$r(t,r));do try{By();break}catch(h){Rp(t,h)}while(!0);if(Gc(),Re=l,Mo.current=u,Ze!==null)throw Error(i(261));return it=null,ct=0,nt}function By(){for(;Ze!==null;)Lp(Ze)}function Vy(){for(;Ze!==null&&!oc();)Lp(Ze)}function Lp(t){var r=Dp(t.alternate,t,It);t.memoizedProps=t.pendingProps,r===null?Ap(t):Ze=r,Mu.current=null}function Ap(t){var r=t;do{var l=r.alternate;if(t=r.return,(r.flags&32768)===0){if(l=Ay(l,r,It),l!==null){Ze=l;return}}else{if(l=Iy(l,r),l!==null){l.flags&=32767,Ze=l;return}if(t!==null)t.flags|=32768,t.subtreeFlags=0,t.deletions=null;else{nt=6,Ze=null;return}}if(r=r.sibling,r!==null){Ze=r;return}Ze=r=t}while(r!==null);nt===0&&(nt=5)}function Dr(t,r,l){var u=Fe,h=Xt.transition;try{Xt.transition=null,Fe=1,Wy(t,r,l,u)}finally{Xt.transition=h,Fe=u}return null}function Wy(t,r,l,u){do Rs();while(dr!==null);if((Re&6)!==0)throw Error(i(327));l=t.finishedWork;var h=t.finishedLanes;if(l===null)return null;if(t.finishedWork=null,t.finishedLanes=0,l===t.current)throw Error(i(177));t.callbackNode=null,t.callbackPriority=0;var v=l.lanes|l.childLanes;if(mc(t,v),t===it&&(Ze=it=null,ct=0),(l.subtreeFlags&2064)===0&&(l.flags&2064)===0||Ro||(Ro=!0,Fp(ls,function(){return Rs(),null})),v=(l.flags&15990)!==0,(l.subtreeFlags&15990)!==0||v){v=Xt.transition,Xt.transition=null;var N=Fe;Fe=1;var T=Re;Re|=4,Mu.current=null,Dy(t,l),bp(l,t),uy(Dc),Ul=!!$c,Dc=$c=null,t.current=l,Fy(l),Fl(),Re=T,Fe=N,Xt.transition=v}else t.current=l;if(Ro&&(Ro=!1,dr=t,To=h),v=t.pendingLanes,v===0&&(ur=null),uc(l.stateNode),Et(t,Ue()),r!==null)for(u=t.onRecoverableError,l=0;l<r.length;l++)h=r[l],u(h.value,{componentStack:h.stack,digest:h.digest});if(Po)throw Po=!1,t=Ru,Ru=null,t;return(To&1)!==0&&t.tag!==0&&Rs(),v=t.pendingLanes,(v&1)!==0?t===Tu?Vi++:(Vi=0,Tu=t):Vi=0,lr(),null}function Rs(){if(dr!==null){var t=Nf(To),r=Xt.transition,l=Fe;try{if(Xt.transition=null,Fe=16>t?16:t,dr===null)var u=!1;else{if(t=dr,dr=null,To=0,(Re&6)!==0)throw Error(i(331));var h=Re;for(Re|=4,me=t.current;me!==null;){var v=me,N=v.child;if((me.flags&16)!==0){var T=v.deletions;if(T!==null){for(var $=0;$<T.length;$++){var K=T[$];for(me=K;me!==null;){var ie=me;switch(ie.tag){case 0:case 11:case 15:Hi(8,ie,v)}var ue=ie.child;if(ue!==null)ue.return=ie,me=ue;else for(;me!==null;){ie=me;var se=ie.sibling,pe=ie.return;if(jp(ie),ie===K){me=null;break}if(se!==null){se.return=pe,me=se;break}me=pe}}}var ge=v.alternate;if(ge!==null){var ye=ge.child;if(ye!==null){ge.child=null;do{var Ge=ye.sibling;ye.sibling=null,ye=Ge}while(ye!==null)}}me=v}}if((v.subtreeFlags&2064)!==0&&N!==null)N.return=v,me=N;else e:for(;me!==null;){if(v=me,(v.flags&2048)!==0)switch(v.tag){case 0:case 11:case 15:Hi(9,v,v.return)}var X=v.sibling;if(X!==null){X.return=v.return,me=X;break e}me=v.return}}var B=t.current;for(me=B;me!==null;){N=me;var Y=N.child;if((N.subtreeFlags&2064)!==0&&Y!==null)Y.return=N,me=Y;else e:for(N=B;me!==null;){if(T=me,(T.flags&2048)!==0)try{switch(T.tag){case 0:case 11:case 15:_o(9,T)}}catch(ve){Ke(T,T.return,ve)}if(T===N){me=null;break e}var fe=T.sibling;if(fe!==null){fe.return=T.return,me=fe;break e}me=T.return}}if(Re=h,lr(),Pt&&typeof Pt.onPostCommitFiberRoot=="function")try{Pt.onPostCommitFiberRoot(os,t)}catch{}u=!0}return u}finally{Fe=l,Xt.transition=r}}return!1}function Ip(t,r,l){r=_s(l,r),r=ep(t,r,1),t=ar(t,r,1),r=vt(),t!==null&&(Er(t,1,r),Et(t,r))}function Ke(t,r,l){if(t.tag===3)Ip(t,t,l);else for(;r!==null;){if(r.tag===3){Ip(r,t,l);break}else if(r.tag===1){var u=r.stateNode;if(typeof r.type.getDerivedStateFromError=="function"||typeof u.componentDidCatch=="function"&&(ur===null||!ur.has(u))){t=_s(l,t),t=tp(r,t,1),r=ar(r,t,1),t=vt(),r!==null&&(Er(r,1,t),Et(r,t));break}}r=r.return}}function qy(t,r,l){var u=t.pingCache;u!==null&&u.delete(r),r=vt(),t.pingedLanes|=t.suspendedLanes&l,it===t&&(ct&l)===l&&(nt===4||nt===3&&(ct&130023424)===ct&&500>Ue()-Pu?$r(t,0):zu|=l),Et(t,r)}function $p(t,r){r===0&&((t.mode&1)===0?r=1:(r=cs,cs<<=1,(cs&130023424)===0&&(cs=4194304)));var l=vt();t=An(t,r),t!==null&&(Er(t,r,l),Et(t,l))}function Uy(t){var r=t.memoizedState,l=0;r!==null&&(l=r.retryLane),$p(t,l)}function Xy(t,r){var l=0;switch(t.tag){case 13:var u=t.stateNode,h=t.memoizedState;h!==null&&(l=h.retryLane);break;case 19:u=t.stateNode;break;default:throw Error(i(314))}u!==null&&u.delete(r),$p(t,l)}var Dp;Dp=function(t,r,l){if(t!==null)if(t.memoizedProps!==r.pendingProps||Nt.current)bt=!0;else{if((t.lanes&l)===0&&(r.flags&128)===0)return bt=!1,Ly(t,r,l);bt=(t.flags&131072)!==0}else bt=!1,We&&(r.flags&1048576)!==0&&gh(r,uo,r.index);switch(r.lanes=0,r.tag){case 2:var u=r.type;Co(t,r),t=r.pendingProps;var h=js(r,ft.current);Cs(r,l),h=au(null,r,u,t,h,l);var v=cu();return r.flags|=1,typeof h=="object"&&h!==null&&typeof h.render=="function"&&h.$$typeof===void 0?(r.tag=1,r.memoizedState=null,r.updateQueue=null,St(u)?(v=!0,oo(r)):v=!1,r.memoizedState=h.state!==null&&h.state!==void 0?h.state:null,tu(r),h.updater=So,r.stateNode=h,h._reactInternals=r,mu(r,u,t,l),r=vu(null,r,u,!0,v,l)):(r.tag=0,We&&v&&qc(r),yt(null,r,h,l),r=r.child),r;case 16:u=r.elementType;e:{switch(Co(t,r),t=r.pendingProps,h=u._init,u=h(u._payload),r.type=u,h=r.tag=Qy(u),t=tn(u,t),h){case 0:r=yu(null,r,u,t,l);break e;case 1:r=up(null,r,u,t,l);break e;case 11:r=ip(null,r,u,t,l);break e;case 14:r=lp(null,r,u,tn(u.type,t),l);break e}throw Error(i(306,u,""))}return r;case 0:return u=r.type,h=r.pendingProps,h=r.elementType===u?h:tn(u,h),yu(t,r,u,h,l);case 1:return u=r.type,h=r.pendingProps,h=r.elementType===u?h:tn(u,h),up(t,r,u,h,l);case 3:e:{if(dp(r),t===null)throw Error(i(387));u=r.pendingProps,v=r.memoizedState,h=v.element,Ch(t,r),go(r,u,null,l);var N=r.memoizedState;if(u=N.element,v.isDehydrated)if(v={element:u,isDehydrated:!1,cache:N.cache,pendingSuspenseBoundaries:N.pendingSuspenseBoundaries,transitions:N.transitions},r.updateQueue.baseState=v,r.memoizedState=v,r.flags&256){h=_s(Error(i(423)),r),r=fp(t,r,u,l,h);break e}else if(u!==h){h=_s(Error(i(424)),r),r=fp(t,r,u,l,h);break e}else for(At=rr(r.stateNode.containerInfo.firstChild),Lt=r,We=!0,en=null,l=Sh(r,null,u,l),r.child=l;l;)l.flags=l.flags&-3|4096,l=l.sibling;else{if(Ns(),u===h){r=$n(t,r,l);break e}yt(t,r,u,l)}r=r.child}return r;case 5:return Mh(r),t===null&&Yc(r),u=r.type,h=r.pendingProps,v=t!==null?t.memoizedProps:null,N=h.children,Fc(u,h)?N=null:v!==null&&Fc(u,v)&&(r.flags|=32),cp(t,r),yt(t,r,N,l),r.child;case 6:return t===null&&Yc(r),null;case 13:return hp(t,r,l);case 4:return nu(r,r.stateNode.containerInfo),u=r.pendingProps,t===null?r.child=Ss(r,null,u,l):yt(t,r,u,l),r.child;case 11:return u=r.type,h=r.pendingProps,h=r.elementType===u?h:tn(u,h),ip(t,r,u,h,l);case 7:return yt(t,r,r.pendingProps,l),r.child;case 8:return yt(t,r,r.pendingProps.children,l),r.child;case 12:return yt(t,r,r.pendingProps.children,l),r.child;case 10:e:{if(u=r.type._context,h=r.pendingProps,v=r.memoizedProps,N=h.value,He(po,u._currentValue),u._currentValue=N,v!==null)if(Jt(v.value,N)){if(v.children===h.children&&!Nt.current){r=$n(t,r,l);break e}}else for(v=r.child,v!==null&&(v.return=r);v!==null;){var T=v.dependencies;if(T!==null){N=v.child;for(var $=T.firstContext;$!==null;){if($.context===u){if(v.tag===1){$=In(-1,l&-l),$.tag=2;var K=v.updateQueue;if(K!==null){K=K.shared;var ie=K.pending;ie===null?$.next=$:($.next=ie.next,ie.next=$),K.pending=$}}v.lanes|=l,$=v.alternate,$!==null&&($.lanes|=l),Jc(v.return,l,r),T.lanes|=l;break}$=$.next}}else if(v.tag===10)N=v.type===r.type?null:v.child;else if(v.tag===18){if(N=v.return,N===null)throw Error(i(341));N.lanes|=l,T=N.alternate,T!==null&&(T.lanes|=l),Jc(N,l,r),N=v.sibling}else N=v.child;if(N!==null)N.return=v;else for(N=v;N!==null;){if(N===r){N=null;break}if(v=N.sibling,v!==null){v.return=N.return,N=v;break}N=N.return}v=N}yt(t,r,h.children,l),r=r.child}return r;case 9:return h=r.type,u=r.pendingProps.children,Cs(r,l),h=qt(h),u=u(h),r.flags|=1,yt(t,r,u,l),r.child;case 14:return u=r.type,h=tn(u,r.pendingProps),h=tn(u.type,h),lp(t,r,u,h,l);case 15:return op(t,r,r.type,r.pendingProps,l);case 17:return u=r.type,h=r.pendingProps,h=r.elementType===u?h:tn(u,h),Co(t,r),r.tag=1,St(u)?(t=!0,oo(r)):t=!1,Cs(r,l),Zh(r,u,h),mu(r,u,h,l),vu(null,r,u,!0,t,l);case 19:return mp(t,r,l);case 22:return ap(t,r,l)}throw Error(i(156,r.tag))};function Fp(t,r){return $l(t,r)}function Yy(t,r,l,u){this.tag=t,this.key=l,this.sibling=this.child=this.return=this.stateNode=this.type=this.elementType=null,this.index=0,this.ref=null,this.pendingProps=r,this.dependencies=this.memoizedState=this.updateQueue=this.memoizedProps=null,this.mode=u,this.subtreeFlags=this.flags=0,this.deletions=null,this.childLanes=this.lanes=0,this.alternate=null}function Yt(t,r,l,u){return new Yy(t,r,l,u)}function Fu(t){return t=t.prototype,!(!t||!t.isReactComponent)}function Qy(t){if(typeof t=="function")return Fu(t)?1:0;if(t!=null){if(t=t.$$typeof,t===ne)return 11;if(t===W)return 14}return 2}function pr(t,r){var l=t.alternate;return l===null?(l=Yt(t.tag,r,t.key,t.mode),l.elementType=t.elementType,l.type=t.type,l.stateNode=t.stateNode,l.alternate=t,t.alternate=l):(l.pendingProps=r,l.type=t.type,l.flags=0,l.subtreeFlags=0,l.deletions=null),l.flags=t.flags&14680064,l.childLanes=t.childLanes,l.lanes=t.lanes,l.child=t.child,l.memoizedProps=t.memoizedProps,l.memoizedState=t.memoizedState,l.updateQueue=t.updateQueue,r=t.dependencies,l.dependencies=r===null?null:{lanes:r.lanes,firstContext:r.firstContext},l.sibling=t.sibling,l.index=t.index,l.ref=t.ref,l}function $o(t,r,l,u,h,v){var N=2;if(u=t,typeof t=="function")Fu(t)&&(N=1);else if(typeof t=="string")N=5;else e:switch(t){case O:return Fr(l.children,h,v,r);case R:N=8,h|=8;break;case V:return t=Yt(12,l,r,h|2),t.elementType=V,t.lanes=v,t;case Z:return t=Yt(13,l,r,h),t.elementType=Z,t.lanes=v,t;case P:return t=Yt(19,l,r,h),t.elementType=P,t.lanes=v,t;case U:return Do(l,h,v,r);default:if(typeof t=="object"&&t!==null)switch(t.$$typeof){case te:N=10;break e;case G:N=9;break e;case ne:N=11;break e;case W:N=14;break e;case q:N=16,u=null;break e}throw Error(i(130,t==null?t:typeof t,""))}return r=Yt(N,l,r,h),r.elementType=t,r.type=u,r.lanes=v,r}function Fr(t,r,l,u){return t=Yt(7,t,u,r),t.lanes=l,t}function Do(t,r,l,u){return t=Yt(22,t,u,r),t.elementType=U,t.lanes=l,t.stateNode={isHidden:!1},t}function Hu(t,r,l){return t=Yt(6,t,null,r),t.lanes=l,t}function Ou(t,r,l){return r=Yt(4,t.children!==null?t.children:[],t.key,r),r.lanes=l,r.stateNode={containerInfo:t.containerInfo,pendingChildren:null,implementation:t.implementation},r}function Ky(t,r,l,u,h){this.tag=r,this.containerInfo=t,this.finishedWork=this.pingCache=this.current=this.pendingChildren=null,this.timeoutHandle=-1,this.callbackNode=this.pendingContext=this.context=null,this.callbackPriority=0,this.eventTimes=Cr(0),this.expirationTimes=Cr(-1),this.entangledLanes=this.finishedLanes=this.mutableReadLanes=this.expiredLanes=this.pingedLanes=this.suspendedLanes=this.pendingLanes=0,this.entanglements=Cr(0),this.identifierPrefix=u,this.onRecoverableError=h,this.mutableSourceEagerHydrationData=null}function Bu(t,r,l,u,h,v,N,T,$){return t=new Ky(t,r,l,T,$),r===1?(r=1,v===!0&&(r|=8)):r=0,v=Yt(3,null,null,r),t.current=v,v.stateNode=t,v.memoizedState={element:u,isDehydrated:l,cache:null,transitions:null,pendingSuspenseBoundaries:null},tu(v),t}function Gy(t,r,l){var u=3<arguments.length&&arguments[3]!==void 0?arguments[3]:null;return{$$typeof:I,key:u==null?null:""+u,children:t,containerInfo:r,implementation:l}}function Hp(t){if(!t)return ir;t=t._reactInternals;e:{if(vn(t)!==t||t.tag!==1)throw Error(i(170));var r=t;do{switch(r.tag){case 3:r=r.stateNode.context;break e;case 1:if(St(r.type)){r=r.stateNode.__reactInternalMemoizedMergedChildContext;break e}}r=r.return}while(r!==null);throw Error(i(171))}if(t.tag===1){var l=t.type;if(St(l))return ph(t,l,r)}return r}function Op(t,r,l,u,h,v,N,T,$){return t=Bu(l,u,!0,t,h,v,N,T,$),t.context=Hp(null),l=t.current,u=vt(),h=fr(l),v=In(u,h),v.callback=r??null,ar(l,v,h),t.current.lanes=h,Er(t,h,u),Et(t,u),t}function Fo(t,r,l,u){var h=r.current,v=vt(),N=fr(h);return l=Hp(l),r.context===null?r.context=l:r.pendingContext=l,r=In(v,N),r.payload={element:t},u=u===void 0?null:u,u!==null&&(r.callback=u),t=ar(h,r,N),t!==null&&(sn(t,h,N,v),xo(t,h,N)),N}function Ho(t){if(t=t.current,!t.child)return null;switch(t.child.tag){case 5:return t.child.stateNode;default:return t.child.stateNode}}function Bp(t,r){if(t=t.memoizedState,t!==null&&t.dehydrated!==null){var l=t.retryLane;t.retryLane=l!==0&&l<r?l:r}}function Vu(t,r){Bp(t,r),(t=t.alternate)&&Bp(t,r)}function Zy(){return null}var Vp=typeof reportError=="function"?reportError:function(t){console.error(t)};function Wu(t){this._internalRoot=t}Oo.prototype.render=Wu.prototype.render=function(t){var r=this._internalRoot;if(r===null)throw Error(i(409));Fo(t,r,null,null)},Oo.prototype.unmount=Wu.prototype.unmount=function(){var t=this._internalRoot;if(t!==null){this._internalRoot=null;var r=t.containerInfo;Ir(function(){Fo(null,t,null,null)}),r[Pn]=null}};function Oo(t){this._internalRoot=t}Oo.prototype.unstable_scheduleHydration=function(t){if(t){var r=Cf();t={blockedOn:null,target:t,priority:r};for(var l=0;l<er.length&&r!==0&&r<er[l].priority;l++);er.splice(l,0,t),l===0&&Mf(t)}};function qu(t){return!(!t||t.nodeType!==1&&t.nodeType!==9&&t.nodeType!==11)}function Bo(t){return!(!t||t.nodeType!==1&&t.nodeType!==9&&t.nodeType!==11&&(t.nodeType!==8||t.nodeValue!==" react-mount-point-unstable "))}function Wp(){}function Jy(t,r,l,u,h){if(h){if(typeof u=="function"){var v=u;u=function(){var K=Ho(N);v.call(K)}}var N=Op(r,u,t,0,null,!1,!1,"",Wp);return t._reactRootContainer=N,t[Pn]=N.current,Ei(t.nodeType===8?t.parentNode:t),Ir(),N}for(;h=t.lastChild;)t.removeChild(h);if(typeof u=="function"){var T=u;u=function(){var K=Ho($);T.call(K)}}var $=Bu(t,0,!1,null,null,!1,!1,"",Wp);return t._reactRootContainer=$,t[Pn]=$.current,Ei(t.nodeType===8?t.parentNode:t),Ir(function(){Fo(r,$,l,u)}),$}function Vo(t,r,l,u,h){var v=l._reactRootContainer;if(v){var N=v;if(typeof h=="function"){var T=h;h=function(){var $=Ho(N);T.call($)}}Fo(r,N,t,h)}else N=Jy(l,r,t,h,u);return Ho(N)}Sf=function(t){switch(t.tag){case 3:var r=t.stateNode;if(r.current.memoizedState.isDehydrated){var l=br(r.pendingLanes);l!==0&&(us(r,l|1),Et(r,Ue()),(Re&6)===0&&(Ps=Ue()+500,lr()))}break;case 13:Ir(function(){var u=An(t,1);if(u!==null){var h=vt();sn(u,t,1,h)}}),Vu(t,1)}},xc=function(t){if(t.tag===13){var r=An(t,134217728);if(r!==null){var l=vt();sn(r,t,134217728,l)}Vu(t,134217728)}},bf=function(t){if(t.tag===13){var r=fr(t),l=An(t,r);if(l!==null){var u=vt();sn(l,t,r,u)}Vu(t,r)}},Cf=function(){return Fe},Ef=function(t,r){var l=Fe;try{return Fe=t,r()}finally{Fe=l}},li=function(t,r,l){switch(r){case"input":if($e(t,l),r=l.name,l.type==="radio"&&r!=null){for(l=t;l.parentNode;)l=l.parentNode;for(l=l.querySelectorAll("input[name="+JSON.stringify(""+r)+'][type="radio"]'),r=0;r<l.length;r++){var u=l[r];if(u!==t&&u.form===t.form){var h=io(u);if(!h)throw Error(i(90));je(u),$e(u,h)}}}break;case"textarea":yn(t,l);break;case"select":r=l.value,r!=null&&dt(t,!!l.multiple,r,!1)}},Rl=Iu,Tl=Ir;var ev={usingClientEntryPoint:!1,Events:[zi,ys,io,zl,Pl,Iu]},Wi={findFiberByHostInstance:_r,bundleType:0,version:"18.3.1",rendererPackageName:"react-dom"},tv={bundleType:Wi.bundleType,version:Wi.version,rendererPackageName:Wi.rendererPackageName,rendererConfig:Wi.rendererConfig,overrideHookState:null,overrideHookStateDeletePath:null,overrideHookStateRenamePath:null,overrideProps:null,overridePropsDeletePath:null,overridePropsRenamePath:null,setErrorHandler:null,setSuspenseHandler:null,scheduleUpdate:null,currentDispatcherRef:z.ReactCurrentDispatcher,findHostInstanceByFiber:function(t){return t=Al(t),t===null?null:t.stateNode},findFiberByHostInstance:Wi.findFiberByHostInstance||Zy,findHostInstancesForRefresh:null,scheduleRefresh:null,scheduleRoot:null,setRefreshHandler:null,getCurrentFiber:null,reconcilerVersion:"18.3.1-next-f1338f8080-20240426"};if(typeof __REACT_DEVTOOLS_GLOBAL_HOOK__<"u"){var Wo=__REACT_DEVTOOLS_GLOBAL_HOOK__;if(!Wo.isDisabled&&Wo.supportsFiber)try{os=Wo.inject(tv),Pt=Wo}catch{}}return _t.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED=ev,_t.createPortal=function(t,r){var l=2<arguments.length&&arguments[2]!==void 0?arguments[2]:null;if(!qu(r))throw Error(i(200));return Gy(t,r,null,l)},_t.createRoot=function(t,r){if(!qu(t))throw Error(i(299));var l=!1,u="",h=Vp;return r!=null&&(r.unstable_strictMode===!0&&(l=!0),r.identifierPrefix!==void 0&&(u=r.identifierPrefix),r.onRecoverableError!==void 0&&(h=r.onRecoverableError)),r=Bu(t,1,!1,null,null,l,!1,u,h),t[Pn]=r.current,Ei(t.nodeType===8?t.parentNode:t),new Wu(r)},_t.findDOMNode=function(t){if(t==null)return null;if(t.nodeType===1)return t;var r=t._reactInternals;if(r===void 0)throw typeof t.render=="function"?Error(i(188)):(t=Object.keys(t).join(","),Error(i(268,t)));return t=Al(r),t=t===null?null:t.stateNode,t},_t.flushSync=function(t){return Ir(t)},_t.hydrate=function(t,r,l){if(!Bo(r))throw Error(i(200));return Vo(null,t,r,!0,l)},_t.hydrateRoot=function(t,r,l){if(!qu(t))throw Error(i(405));var u=l!=null&&l.hydratedSources||null,h=!1,v="",N=Vp;if(l!=null&&(l.unstable_strictMode===!0&&(h=!0),l.identifierPrefix!==void 0&&(v=l.identifierPrefix),l.onRecoverableError!==void 0&&(N=l.onRecoverableError)),r=Op(r,null,t,1,l??null,h,!1,v,N),t[Pn]=r.current,Ei(t),u)for(t=0;t<u.length;t++)l=u[t],h=l._getVersion,h=h(l._source),r.mutableSourceEagerHydrationData==null?r.mutableSourceEagerHydrationData=[l,h]:r.mutableSourceEagerHydrationData.push(l,h);return new Oo(r)},_t.render=function(t,r,l){if(!Bo(r))throw Error(i(200));return Vo(null,t,r,!1,l)},_t.unmountComponentAtNode=function(t){if(!Bo(t))throw Error(i(40));return t._reactRootContainer?(Ir(function(){Vo(null,null,t,!1,function(){t._reactRootContainer=null,t[Pn]=null})}),!0):!1},_t.unstable_batchedUpdates=Iu,_t.unstable_renderSubtreeIntoContainer=function(t,r,l,u){if(!Bo(l))throw Error(i(200));if(t==null||t._reactInternals===void 0)throw Error(i(38));return Vo(t,r,l,!1,u)},_t.version="18.3.1-next-f1338f8080-20240426",_t}var Zp;function C0(){if(Zp)return Yu.exports;Zp=1;function e(){if(!(typeof __REACT_DEVTOOLS_GLOBAL_HOOK__>"u"||typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE!="function"))try{__REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(e)}catch(s){console.error(s)}}return e(),Yu.exports=cv(),Yu.exports}var Jp;function uv(){if(Jp)return qo;Jp=1;var e=C0();return qo.createRoot=e.createRoot,qo.hydrateRoot=e.hydrateRoot,qo}var dv=uv();/**
 * react-router v7.18.4
 *
 * Copyright (c) Remix Software Inc.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE.md file in the root directory of this source tree.
 *
 * @license MIT
 */var Hd=/^(?:[a-z][a-z0-9+.-]*:|[\\/]{2})/i,E0=/^[\\/]{2}/;function fv(e,s){return s+e.replace(/\\/g,"/")}var em="popstate";function tm(e){return typeof e=="object"&&e!=null&&"pathname"in e&&"search"in e&&"hash"in e&&"state"in e&&"key"in e}function hv(e={}){function s(o,c){let{pathname:d="/",search:f="",hash:p=""}=ns(o.location.hash.substring(1));return!d.startsWith("/")&&!d.startsWith(".")&&(d="/"+d),gd("",{pathname:d,search:f,hash:p},c.state&&c.state.usr||null,c.state&&c.state.key||"default")}function i(o,c){let d=o.document.querySelector("base"),f="";if(d&&d.getAttribute("href")){let p=o.location.href,y=p.indexOf("#");f=y===-1?p:p.slice(0,y)}return f+"#"+(typeof c=="string"?c:Yr(c))}function a(o,c){Dt(o.pathname.charAt(0)==="/",`relative pathnames are not supported in hash history.push(${JSON.stringify(c)})`)}return mv(s,i,a,e)}function qe(e,s){if(e===!1||e===null||typeof e>"u")throw new Error(s)}function Dt(e,s){if(!e){typeof console<"u"&&console.warn(s);try{throw new Error(s)}catch{}}}function pv(){return Math.random().toString(36).substring(2,10)}function nm(e,s){return{usr:e.state,key:e.key,idx:s,masked:e.mask?{pathname:e.pathname,search:e.search,hash:e.hash}:void 0}}function gd(e,s,i=null,a,o){return{pathname:typeof e=="string"?e:e.pathname,search:"",hash:"",...typeof s=="string"?ns(s):s,state:i,key:s&&s.key||a||pv(),mask:o}}function Yr({pathname:e="/",search:s="",hash:i=""}){return s&&s!=="?"&&(e+=s.charAt(0)==="?"?s:"?"+s),i&&i!=="#"&&(e+=i.charAt(0)==="#"?i:"#"+i),e}function ns(e){let s={};if(e){let i=e.indexOf("#");i>=0&&(s.hash=e.substring(i),e=e.substring(0,i));let a=e.indexOf("?");a>=0&&(s.search=e.substring(a),e=e.substring(0,a)),e&&(s.pathname=e)}return s}function mv(e,s,i,a={}){let{window:o=document.defaultView,v5Compat:c=!1}=a,d=o.history,f="POP",p=null,y=g();y==null&&(y=0,d.replaceState({...d.state,idx:y},""));function g(){return(d.state||{idx:null}).idx}function m(){f="POP";let C=g(),b=C==null?null:C-y;y=C,p&&p({action:f,location:E.location,delta:b})}function x(C,b){f="PUSH";let M=tm(C)?C:gd(E.location,C,b);i&&i(M,C),y=g()+1;let S=nm(M,y),z=E.createHref(M.mask||M);try{d.pushState(S,"",z)}catch(A){if(A instanceof DOMException&&A.name==="DataCloneError")throw A;o.location.assign(z)}c&&p&&p({action:f,location:E.location,delta:1})}function j(C,b){f="REPLACE";let M=tm(C)?C:gd(E.location,C,b);i&&i(M,C),y=g();let S=nm(M,y),z=E.createHref(M.mask||M);d.replaceState(S,"",z),c&&p&&p({action:f,location:E.location,delta:0})}function w(C){return xv(o,C)}let E={get action(){return f},get location(){return e(o,d)},listen(C){if(p)throw new Error("A history only accepts one active listener");return o.addEventListener(em,m),p=C,()=>{o.removeEventListener(em,m),p=null}},createHref(C){return s(o,C)},createURL:w,encodeLocation(C){let b=w(C);return{pathname:b.pathname,search:b.search,hash:b.hash}},push:x,replace:j,go(C){return d.go(C)}};return E}function xv(e,s,i=!1){let a="http://localhost";e&&(a=e.location.origin!=="null"?e.location.origin:e.location.href),qe(a,"No window.location.(origin|href) available to create URL");let o=typeof s=="string"?s:Yr(s);return o=o.replace(/ $/,"%20"),!i&&E0.test(o)&&(o=a+o),new URL(o,a)}function _0(e,s,i="/"){return gv(e,s,i,!1)}function gv(e,s,i,a,o){let c=typeof s=="string"?ns(s):s,d=Vn(c.pathname||"/",i);if(d==null)return null;let f=yv(e),p=null,y=Mv(d);for(let g=0;p==null&&g<f.length;++g)p=_v(f[g],y,a);return p}function yv(e){let s=M0(e);return vv(s),s}function M0(e,s=[],i=[],a="",o=!1){let c=(d,f,p=o,y)=>{let g={relativePath:y===void 0?d.path||"":y,caseSensitive:d.caseSensitive===!0,childrenIndex:f,route:d};if(g.relativePath.startsWith("/")){if(!g.relativePath.startsWith(a)&&p)return;qe(g.relativePath.startsWith(a),`Absolute route path "${g.relativePath}" nested under path "${a}" is not valid. An absolute child route path must start with the combined path of all its parent routes.`),g.relativePath=g.relativePath.slice(a.length)}let m=dn([a,g.relativePath]),x=i.concat(g);d.children&&d.children.length>0&&(qe(d.index!==!0,`Index routes must not have child routes. Please remove all child routes from route path "${m}".`),M0(d.children,s,x,m,p)),!(d.path==null&&!d.index)&&s.push({path:m,score:Cv(m,d.index),routesMeta:x.map((j,w)=>{let[E,C]=R0(j.relativePath,j.caseSensitive,w===x.length-1);return{...j,matcher:E,compiledParams:C}})})};return e.forEach((d,f)=>{var p;if(d.path===""||!((p=d.path)!=null&&p.includes("?")))c(d,f);else for(let y of z0(d.path))c(d,f,!0,y)}),s}function z0(e){let s=e.split("/");if(s.length===0)return[];let[i,...a]=s,o=i.endsWith("?"),c=i.replace(/\?$/,"");if(a.length===0)return o?[c,""]:[c];let d=z0(a.join("/")),f=[];return f.push(...d.map(p=>p===""?c:[c,p].join("/"))),o&&f.push(...d),f.map(p=>e.startsWith("/")&&p===""?"/":p)}function vv(e){e.sort((s,i)=>s.score!==i.score?i.score-s.score:Ev(s.routesMeta.map(a=>a.childrenIndex),i.routesMeta.map(a=>a.childrenIndex)))}var jv=/^:[\w-]+$/,wv=3,kv=2,Nv=1,Sv=10,bv=-2,rm=e=>e==="*";function Cv(e,s){let i=e.split("/"),a=i.length;return i.some(rm)&&(a+=bv),s&&(a+=kv),i.filter(o=>!rm(o)).reduce((o,c)=>o+(jv.test(c)?wv:c===""?Nv:Sv),a)}function Ev(e,s){return e.length===s.length&&e.slice(0,-1).every((a,o)=>a===s[o])?e[e.length-1]-s[s.length-1]:0}function _v(e,s,i=!1){let{routesMeta:a}=e,o={},c="/",d=[];for(let f=0;f<a.length;++f){let p=a[f],y=f===a.length-1,g=c==="/"?s:s.slice(c.length)||"/",m={path:p.relativePath,caseSensitive:p.caseSensitive,end:y},x=p.matcher&&p.compiledParams?P0(m,g,p.matcher,p.compiledParams):pa(m,g),j=p.route;if(!x&&y&&i&&!a[a.length-1].route.index&&(x=pa({path:p.relativePath,caseSensitive:p.caseSensitive,end:!1},g)),!x)return null;Object.assign(o,x.params),d.push({params:o,pathname:dn([c,x.pathname]),pathnameBase:Rv(dn([c,x.pathnameBase])),route:j}),x.pathnameBase!=="/"&&(c=dn([c,x.pathnameBase]))}return d}function pa(e,s){typeof e=="string"&&(e={path:e,caseSensitive:!1,end:!0});let[i,a]=R0(e.path,e.caseSensitive,e.end);return P0(e,s,i,a)}function P0(e,s,i,a){let o=s.match(i);if(!o)return null;let c=o[0],d=Fs(c,1),f=o.slice(1);return{params:a.reduce((y,{paramName:g,isOptional:m},x)=>{if(g==="*"){let w=f[x]||"";d=Fs(c.slice(0,c.length-w.length),1)}const j=f[x];return m&&!j?y[g]=void 0:y[g]=(j||"").replace(/%2F/g,"/"),y},{}),pathname:c,pathnameBase:d,pattern:e}}function R0(e,s=!1,i=!0){Dt(e==="*"||!e.endsWith("*")||e.endsWith("/*"),`Route path "${e}" will be treated as if it were "${e.replace(/\*$/,"/*")}" because the \`*\` character must always follow a \`/\` in the pattern. To get rid of this warning, please change the route path to "${e.replace(/\*$/,"/*")}".`);let a=[],o="^"+e.replace(/\/*\*?$/,"").replace(/^\/*/,"/").replace(/[\\.*+^${}|()[\]]/g,"\\$&").replace(/\/:([\w-]+)(\?)?/g,(d,f,p,y,g)=>{if(a.push({paramName:f,isOptional:p!=null}),p){let m=g.charAt(y+d.length);return m&&m!=="/"?"/([^\\/]*)":"(?:/([^\\/]*))?"}return"/([^\\/]+)"}).replace(/\/([\w-]+)\?(\/|$)/g,"(/$1)?$2");return e.endsWith("*")?(a.push({paramName:"*"}),o+=e==="*"||e==="/*"?"(.*)$":"(?:\\/(.+)|\\/*)$"):i?o+="\\/*$":e!==""&&e!=="/"&&(o+="(?:(?=\\/|$))"),[new RegExp(o,s?void 0:"i"),a]}function Mv(e){try{return e.split("/").map(s=>decodeURIComponent(s).replace(/\//g,"%2F")).join("/")}catch(s){return Dt(!1,`The URL path "${e}" could not be decoded because it is a malformed URL segment. This is probably due to a bad percent encoding (${s}).`),e}}function Vn(e,s){if(s==="/")return e;if(!e.toLowerCase().startsWith(s.toLowerCase()))return null;let i=s.endsWith("/")?s.length-1:s.length,a=e.charAt(i);return a&&a!=="/"?null:e.slice(i)||"/"}function zv(e,s="/"){let{pathname:i,search:a="",hash:o=""}=typeof e=="string"?ns(e):e,c;return i?(i=T0(i),i.startsWith("/")||i.startsWith("\\")?c=sm(i.substring(1),"/"):c=sm(i,s)):c=s,{pathname:c,search:Tv(a),hash:Lv(o)}}function sm(e,s){let i=Fs(s).split("/");return e.split("/").forEach(o=>{o===".."?i.length>1&&i.pop():o!=="."&&i.push(o)}),i.length>1?i.join("/"):"/"}function Gu(e,s,i,a){return`Cannot include a '${e}' character in a manually specified \`to.${s}\` field [${JSON.stringify(a)}].  Please separate it out to the \`to.${i}\` field. Alternatively you may provide the full path as a string in <Link to="..."> and the router will parse it for you.`}function Pv(e){return e.filter((s,i)=>i===0||s.route.path&&s.route.path.length>0)}function Od(e){let s=Pv(e);return s.map((i,a)=>a===s.length-1?i.pathname:i.pathnameBase)}function za(e,s,i,a=!1){let o;typeof e=="string"?o=ns(e):(o={...e},qe(!o.pathname||!o.pathname.includes("?"),Gu("?","pathname","search",o)),qe(!o.pathname||!o.pathname.includes("#"),Gu("#","pathname","hash",o)),qe(!o.search||!o.search.includes("#"),Gu("#","search","hash",o)));let c=e===""||o.pathname==="",d=c?"/":o.pathname,f;if(d==null)f=i;else{let m=s.length-1;if(!a&&d.startsWith("..")){let x=d.split("/");for(;x[0]==="..";)x.shift(),m-=1;o.pathname=x.join("/")}f=m>=0?s[m]:"/"}let p=zv(o,f),y=d&&d!=="/"&&d.endsWith("/"),g=(c||d===".")&&i.endsWith("/");return!p.pathname.endsWith("/")&&(y||g)&&(p.pathname+="/"),p}var T0=e=>e.replace(/[\\/]{2,}/g,"/"),dn=e=>T0(e.join("/"));function Fs(e,s=0){let i=e.length;for(;i>s&&e.charCodeAt(i-1)===47;)i--;return i===e.length?e:e.slice(0,i)}var Rv=e=>Fs(e).replace(/^\/*/,"/"),Tv=e=>!e||e==="?"?"":e.startsWith("?")?e:"?"+e,Lv=e=>!e||e==="#"?"":e.startsWith("#")?e:"#"+e,Av=class{constructor(e,s,i,a=!1){this.status=e,this.statusText=s||"",this.internal=a,i instanceof Error?(this.data=i.toString(),this.error=i):this.data=i}};function Iv(e){return e!=null&&typeof e.status=="number"&&typeof e.statusText=="string"&&typeof e.internal=="boolean"&&"data"in e}function $v(e){let s=e.map(i=>i.route.path).filter(Boolean);return dn(s)||"/"}var L0=typeof window<"u"&&typeof window.document<"u"&&typeof window.document.createElement<"u";function A0(e,s){let i=e;if(typeof i!="string"||!Hd.test(i))return{absoluteURL:void 0,isExternal:!1,to:i};let a=i,o=!1;if(L0)try{let c=new URL(window.location.href),d=E0.test(i)?new URL(fv(i,c.protocol)):new URL(i),f=Vn(d.pathname,s);d.origin===c.origin&&f!=null?i=f+d.search+d.hash:o=!0}catch{Dt(!1,`<Link to="${i}"> contains an invalid URL which will probably break when clicked - please update to a valid URL path.`)}return{absoluteURL:a,isExternal:o,to:i}}Object.getOwnPropertyNames(Object.prototype).sort().join("\0");var im=new URL("http://localhost");function Bd(e){if(e.createURL)return e.createURL("/");try{return new URL(e.createHref("/"),im)}catch{return im}}function Zu(e,s){return e.origin===s.origin&&(e.origin!=="null"||e.protocol===s.protocol&&e.host===s.host)}function Dv(e,s){if(e.startsWith("//"))return!0;let i=s.protocol.toLowerCase();return e.toLowerCase().startsWith(i)?s.host===""||e.slice(i.length).startsWith("//"):!1}function Vd(e,s,i,a){let o=null;try{o=e==null?null:new URL(e,i)}catch{}let c=new URL(s,i),d=o!=null&&!Zu(o,i),f=!Zu(c,i);if(a==="reject"){if(d||f)throw new Error("External navigation is not allowed")}else if(f&&(o==null||!Dv(e,o)||!Zu(o,c)))throw new Error("External navigation is not allowed")}var I0=["POST","PUT","PATCH","DELETE"];new Set(I0);var Fv=["GET",...I0];new Set(Fv);var Hv=["about:","blob:","chrome:","chrome-untrusted:","content:","data:","devtools:","file:","filesystem:","javascript:"];function Ov(e){try{return Hv.includes(new URL(e).protocol)}catch{return!1}}var Js=k.createContext(null);Js.displayName="DataRouter";var Pa=k.createContext(null);Pa.displayName="DataRouterState";var $0=k.createContext(!1);function Bv(){return k.useContext($0)}var D0=k.createContext({isTransitioning:!1});D0.displayName="ViewTransition";var Vv=k.createContext(new Map);Vv.displayName="Fetchers";var Wv=k.createContext(null);Wv.displayName="Await";var Ht=k.createContext(null);Ht.displayName="Navigation";var ml=k.createContext(null);ml.displayName="Location";var pn=k.createContext({outlet:null,matches:[],isDataRoute:!1});pn.displayName="Route";var Wd=k.createContext(null);Wd.displayName="RouteError";var F0="REACT_ROUTER_ERROR",qv="REDIRECT",Uv="ROUTE_ERROR_RESPONSE";function Xv(e){if(e.startsWith(`${F0}:${qv}:{`))try{let s=JSON.parse(e.slice(28));if(typeof s=="object"&&s&&typeof s.status=="number"&&typeof s.statusText=="string"&&typeof s.location=="string"&&typeof s.reloadDocument=="boolean"&&typeof s.replace=="boolean")return s}catch{}}function Yv(e){if(e.startsWith(`${F0}:${Uv}:{`))try{let s=JSON.parse(e.slice(40));if(typeof s=="object"&&s&&typeof s.status=="number"&&typeof s.statusText=="string")return new Av(s.status,s.statusText,s.data)}catch{}}function Qv(e,{relative:s}={}){qe(ei(),"useHref() may be used only in the context of a <Router> component.");let{basename:i,navigator:a}=k.useContext(Ht),{hash:o,pathname:c,search:d}=gl(e,{relative:s}),f=c;return i!=="/"&&(f=c==="/"?i:dn([i,c])),a.createHref({pathname:f,search:d,hash:o})}function ei(){return k.useContext(ml)!=null}function Gt(){return qe(ei(),"useLocation() may be used only in the context of a <Router> component."),k.useContext(ml).location}var H0="You should call navigate() in a React.useEffect(), not when your component is first rendered.";function O0(e){k.useContext(Ht).static||k.useLayoutEffect(e)}function Zt(){let{isDataRoute:e}=k.useContext(pn);return e?a2():Kv()}function Kv(){qe(ei(),"useNavigate() may be used only in the context of a <Router> component.");let e=k.useContext(Js),{basename:s,navigator:i}=k.useContext(Ht),{matches:a}=k.useContext(pn),{pathname:o}=Gt(),c=JSON.stringify(Od(a)),d=k.useRef(!1);return O0(()=>{d.current=!0}),k.useCallback((p,y={})=>{if(Dt(d.current,H0),!d.current)return;if(typeof p=="number"){i.go(p);return}let g=za(p,JSON.parse(c),o,y.relative==="path");e==null&&s!=="/"&&(g.pathname=g.pathname==="/"?s:dn([s,g.pathname])),Vd(typeof p=="string"?p:Yr(p),i.createHref(g),Bd(i),"reject"),(y.replace?i.replace:i.push)(g,y.state,y)},[s,i,c,o,e])}k.createContext(null);function xl(){let{matches:e}=k.useContext(pn),s=e[e.length-1];return(s==null?void 0:s.params)??{}}function gl(e,{relative:s}={}){let{matches:i}=k.useContext(pn),{pathname:a}=Gt(),o=JSON.stringify(Od(i));return k.useMemo(()=>za(e,JSON.parse(o),a,s==="path"),[e,o,a,s])}function Gv(e,s){return B0(e,s)}function B0(e,s,i){var C;qe(ei(),"useRoutes() may be used only in the context of a <Router> component.");let{navigator:a}=k.useContext(Ht),{matches:o}=k.useContext(pn),c=o[o.length-1],d=c?c.params:{},f=c?c.pathname:"/",p=c?c.pathnameBase:"/",y=c&&c.route;{let b=y&&y.path||"";W0(f,!y||b.endsWith("*")||b.endsWith("*?"),`You rendered descendant <Routes> (or called \`useRoutes()\`) at "${f}" (under <Route path="${b}">) but the parent route path has no trailing "*". This means if you navigate deeper, the parent won't match anymore and therefore the child routes will never render.

Please change the parent <Route path="${b}"> to <Route path="${b==="/"?"*":`${b}/*`}">.`)}let g=Gt(),m;if(s){let b=typeof s=="string"?ns(s):s;qe(p==="/"||((C=b.pathname)==null?void 0:C.startsWith(p)),`When overriding the location using \`<Routes location>\` or \`useRoutes(routes, location)\`, the location pathname must begin with the portion of the URL pathname that was matched by all parent routes. The current pathname base is "${p}" but pathname "${b.pathname}" was given in the \`location\` prop.`),m=b}else m=g;let x=m.pathname||"/",j=x;if(p!=="/"){let b=p.replace(/^\//,"").split("/");j="/"+x.replace(/^\//,"").split("/").slice(b.length).join("/")}let w=i&&i.state.matches.length?i.state.matches.map(b=>Object.assign(b,{route:i.manifest[b.route.id]||b.route})):_0(e,{pathname:j});Dt(y||w!=null,`No routes matched location "${m.pathname}${m.search}${m.hash}" `),Dt(w==null||w[w.length-1].route.element!==void 0||w[w.length-1].route.Component!==void 0||w[w.length-1].route.lazy!==void 0,`Matched leaf route at location "${m.pathname}${m.search}${m.hash}" does not have an element or Component. This means it will render an <Outlet /> with a null value by default resulting in an "empty" page.`);let E=n2(w&&w.map(b=>Object.assign({},b,{params:Object.assign({},d,b.params),pathname:dn([p,a.encodeLocation?a.encodeLocation(b.pathname.replace(/%/g,"%25").replace(/\?/g,"%3F").replace(/#/g,"%23")).pathname:b.pathname]),pathnameBase:b.pathnameBase==="/"?p:dn([p,a.encodeLocation?a.encodeLocation(b.pathnameBase.replace(/%/g,"%25").replace(/\?/g,"%3F").replace(/#/g,"%23")).pathname:b.pathnameBase])})),o,i);return s&&E?k.createElement(ml.Provider,{value:{location:{pathname:"/",search:"",hash:"",state:null,key:"default",mask:void 0,...m},navigationType:"POP"}},E):E}function Zv(){let e=o2(),s=Iv(e)?`${e.status} ${e.statusText}`:e instanceof Error?e.message:JSON.stringify(e),i=e instanceof Error?e.stack:null,a="rgba(200,200,200, 0.5)",o={padding:"0.5rem",backgroundColor:a},c={padding:"2px 4px",backgroundColor:a},d=null;return console.error("Error handled by React Router default ErrorBoundary:",e),d=k.createElement(k.Fragment,null,k.createElement("p",null,"💿 Hey developer 👋"),k.createElement("p",null,"You can provide a way better UX than this when your app throws errors by providing your own ",k.createElement("code",{style:c},"ErrorBoundary")," or"," ",k.createElement("code",{style:c},"errorElement")," prop on your route.")),k.createElement(k.Fragment,null,k.createElement("h2",null,"Unexpected Application Error!"),k.createElement("h3",{style:{fontStyle:"italic"}},s),i?k.createElement("pre",{style:o},i):null,d)}var Jv=k.createElement(Zv,null),V0=class extends k.Component{constructor(e){super(e),this.state={location:e.location,revalidation:e.revalidation,error:e.error}}static getDerivedStateFromError(e){return{error:e}}static getDerivedStateFromProps(e,s){return s.location!==e.location||s.revalidation!=="idle"&&e.revalidation==="idle"?{error:e.error,location:e.location,revalidation:e.revalidation}:{error:e.error!==void 0?e.error:s.error,location:s.location,revalidation:e.revalidation||s.revalidation}}componentDidCatch(e,s){this.props.onError?this.props.onError(e,s):console.error("React Router caught the following error during render",e)}render(){let e=this.state.error;if(this.context&&typeof e=="object"&&e&&"digest"in e&&typeof e.digest=="string"){const i=Yv(e.digest);i&&(e=i)}let s=e!==void 0?k.createElement(pn.Provider,{value:this.props.routeContext},k.createElement(Wd.Provider,{value:e,children:this.props.component})):this.props.children;return this.context?k.createElement(e2,{error:e},s):s}};V0.contextType=$0;var Ju=new WeakMap;function e2({children:e,error:s}){let{basename:i,navigator:a}=k.useContext(Ht);if(typeof s=="object"&&s&&"digest"in s&&typeof s.digest=="string"){let o=Xv(s.digest);if(o){let c=Ju.get(s);if(c)throw c;let d=A0(o.location,i),f=d.absoluteURL||d.to;if(Vd(o.location,f,Bd(a),"allow-explicit"),Ov(f))throw new Error("Invalid redirect location");if(L0&&!Ju.get(s))if(d.isExternal||o.reloadDocument)window.location.href=f;else{const p=Promise.resolve().then(()=>window.__reactRouterDataRouter.navigate(d.to,{replace:o.replace}));throw Ju.set(s,p),p}return k.createElement("meta",{httpEquiv:"refresh",content:`0;url=${f}`})}}return e}function t2({routeContext:e,match:s,children:i}){let a=k.useContext(Js);return a&&a.static&&a.staticContext&&(s.route.errorElement||s.route.ErrorBoundary)&&(a.staticContext._deepestRenderedBoundaryId=s.route.id),k.createElement(pn.Provider,{value:e},i)}function n2(e,s=[],i){let a=i==null?void 0:i.state;if(e==null){if(!a)return null;if(a.errors)e=a.matches;else if(s.length===0&&!a.initialized&&a.matches.length>0)e=a.matches;else return null}let o=e,c=a==null?void 0:a.errors;if(c!=null){let g=o.findIndex(m=>m.route.id&&(c==null?void 0:c[m.route.id])!==void 0);qe(g>=0,`Could not find a matching route for errors on route IDs: ${Object.keys(c).join(",")}`),o=o.slice(0,Math.min(o.length,g+1))}let d=!1,f=-1;if(i&&a){d=a.renderFallback;for(let g=0;g<o.length;g++){let m=o[g];if((m.route.HydrateFallback||m.route.hydrateFallbackElement)&&(f=g),m.route.id){let{loaderData:x,errors:j}=a,w=m.route.loader&&!x.hasOwnProperty(m.route.id)&&(!j||j[m.route.id]===void 0);if(m.route.lazy||w){i.isStatic&&(d=!0),f>=0?o=o.slice(0,f+1):o=[o[0]];break}}}}let p=i==null?void 0:i.onError,y=a&&p?(g,m)=>{var x,j;p(g,{location:a.location,params:((j=(x=a.matches)==null?void 0:x[0])==null?void 0:j.params)??{},pattern:$v(a.matches),errorInfo:m})}:void 0;return o.reduceRight((g,m,x)=>{let j,w=!1,E=null,C=null;a&&(j=c&&m.route.id?c[m.route.id]:void 0,E=m.route.errorElement||Jv,d&&(f<0&&x===0?(W0("route-fallback",!1,"No `HydrateFallback` element provided to render during initial hydration"),w=!0,C=null):f===x&&(w=!0,C=m.route.hydrateFallbackElement||null)));let b=s.concat(o.slice(0,x+1)),M=()=>{let S;return j?S=E:w?S=C:m.route.Component?S=k.createElement(m.route.Component,null):m.route.element?S=m.route.element:S=g,k.createElement(t2,{match:m,routeContext:{outlet:g,matches:b,isDataRoute:a!=null},children:S})};return a&&(m.route.ErrorBoundary||m.route.errorElement||x===0)?k.createElement(V0,{location:a.location,revalidation:a.revalidation,component:E,error:j,children:M(),routeContext:{outlet:null,matches:b,isDataRoute:!0},onError:y}):M()},null)}function qd(e){return`${e} must be used within a data router.  See https://reactrouter.com/en/main/routers/picking-a-router.`}function r2(e){let s=k.useContext(Js);return qe(s,qd(e)),s}function s2(e){let s=k.useContext(Pa);return qe(s,qd(e)),s}function i2(e){let s=k.useContext(pn);return qe(s,qd(e)),s}function Ud(e){let s=i2(e),i=s.matches[s.matches.length-1];return qe(i.route.id,`${e} can only be used on routes that contain a unique "id"`),i.route.id}function l2(){return Ud("useRouteId")}function o2(){var a;let e=k.useContext(Wd),s=s2("useRouteError"),i=Ud("useRouteError");return e!==void 0?e:(a=s.errors)==null?void 0:a[i]}function a2(){let{router:e}=r2("useNavigate"),s=Ud("useNavigate"),i=k.useRef(!1);return O0(()=>{i.current=!0}),k.useCallback(async(o,c={})=>{Dt(i.current,H0),i.current&&(typeof o=="number"?await e.navigate(o):await e.navigate(o,{fromRouteId:s,...c}))},[e,s])}var lm={};function W0(e,s,i){!s&&!lm[e]&&(lm[e]=!0,Dt(!1,i))}k.memo(c2);function c2({routes:e,manifest:s,future:i,state:a,isStatic:o,onError:c}){return B0(e,void 0,{manifest:s,state:a,isStatic:o,onError:c})}function u2({to:e,replace:s,state:i,relative:a}){qe(ei(),"<Navigate> may be used only in the context of a <Router> component.");let{static:o,navigator:c}=k.useContext(Ht);Dt(!o,"<Navigate> must not be used on the initial render in a <StaticRouter>. This is a no-op, but you should modify your code so the <Navigate> is only ever rendered in response to some user interaction or state change.");let{matches:d}=k.useContext(pn),{pathname:f}=Gt(),p=Zt(),y=za(e,Od(d),f,a==="path");Vd(typeof e=="string"?e:Yr(e),c.createHref(y),Bd(c),"reject");let g=JSON.stringify(y);return k.useEffect(()=>{p(JSON.parse(g),{replace:s,state:i,relative:a})},[p,g,a,s,i]),null}function xt(e){qe(!1,"A <Route> is only ever to be used as the child of <Routes> element, never rendered directly. Please wrap your <Route> in a <Routes>.")}function d2({basename:e="/",children:s=null,location:i,navigationType:a="POP",navigator:o,static:c=!1,useTransitions:d}){qe(!ei(),"You cannot render a <Router> inside another <Router>. You should never have more than one in your app.");let f=e.replace(/^\/*/,"/"),p=k.useMemo(()=>({basename:f,navigator:o,static:c,useTransitions:d,future:{}}),[f,o,c,d]);typeof i=="string"&&(i=ns(i));let{pathname:y="/",search:g="",hash:m="",state:x=null,key:j="default",mask:w}=i,E=k.useMemo(()=>{let C=Vn(y,f);return C==null?null:{location:{pathname:C,search:g,hash:m,state:x,key:j,mask:w},navigationType:a}},[f,y,g,m,x,j,a,w]);return Dt(E!=null,`<Router basename="${f}"> is not able to match the URL "${y}${g}${m}" because it does not start with the basename, so the <Router> won't render anything.`),E==null?null:k.createElement(Ht.Provider,{value:p},k.createElement(ml.Provider,{children:s,value:E}))}function q0({children:e,location:s}){return Gv(yd(e),s)}function yd(e,s=[]){let i=[];return k.Children.forEach(e,(a,o)=>{if(!k.isValidElement(a))return;let c=[...s,o];if(a.type===k.Fragment){i.push.apply(i,yd(a.props.children,c));return}qe(a.type===xt,`[${typeof a.type=="string"?a.type:a.type.name}] is not a <Route> component. All component children of <Routes> must be a <Route> or <React.Fragment>`),qe(!a.props.index||!a.props.children,"An index route cannot have child routes.");let d={id:a.props.id||c.join("-"),caseSensitive:a.props.caseSensitive,element:a.props.element,Component:a.props.Component,index:a.props.index,path:a.props.path,middleware:a.props.middleware,loader:a.props.loader,action:a.props.action,hydrateFallbackElement:a.props.hydrateFallbackElement,HydrateFallback:a.props.HydrateFallback,errorElement:a.props.errorElement,ErrorBoundary:a.props.ErrorBoundary,hasErrorBoundary:a.props.hasErrorBoundary===!0||a.props.ErrorBoundary!=null||a.props.errorElement!=null,shouldRevalidate:a.props.shouldRevalidate,handle:a.props.handle,lazy:a.props.lazy};a.props.children&&(d.children=yd(a.props.children,c)),i.push(d)}),i}var sa="get",ia="application/x-www-form-urlencoded";function Ra(e){return typeof HTMLElement<"u"&&e instanceof HTMLElement}function f2(e){return Ra(e)&&e.tagName.toLowerCase()==="button"}function h2(e){return Ra(e)&&e.tagName.toLowerCase()==="form"}function p2(e){return Ra(e)&&e.tagName.toLowerCase()==="input"}function m2(e){return!!(e.metaKey||e.altKey||e.ctrlKey||e.shiftKey)}function x2(e,s){return e.button===0&&(!s||s==="_self")&&!m2(e)}function vd(e=""){return new URLSearchParams(typeof e=="string"||Array.isArray(e)||e instanceof URLSearchParams?e:Object.keys(e).reduce((s,i)=>{let a=e[i];return s.concat(Array.isArray(a)?a.map(o=>[i,o]):[[i,a]])},[]))}function g2(e,s){let i=vd(e);return s&&s.forEach((a,o)=>{i.has(o)||s.getAll(o).forEach(c=>{i.append(o,c)})}),i}var Uo=null;function y2(){if(Uo===null)try{new FormData(document.createElement("form"),0),Uo=!1}catch{Uo=!0}return Uo}var v2=new Set(["application/x-www-form-urlencoded","multipart/form-data","text/plain"]);function ed(e){return e!=null&&!v2.has(e)?(Dt(!1,`"${e}" is not a valid \`encType\` for \`<Form>\`/\`<fetcher.Form>\` and will default to "${ia}"`),null):e}function j2(e,s){let i,a,o,c,d;if(h2(e)){let f=e.getAttribute("action");a=f?Vn(f,s):null,i=e.getAttribute("method")||sa,o=ed(e.getAttribute("enctype"))||ia,c=new FormData(e)}else if(f2(e)||p2(e)&&(e.type==="submit"||e.type==="image")){let f=e.form;if(f==null)throw new Error('Cannot submit a <button> or <input type="submit"> without a <form>');let p=e.getAttribute("formaction")||f.getAttribute("action");if(a=p?Vn(p,s):null,i=e.getAttribute("formmethod")||f.getAttribute("method")||sa,o=ed(e.getAttribute("formenctype"))||ed(f.getAttribute("enctype"))||ia,c=new FormData(f,e),!y2()){let{name:y,type:g,value:m}=e;if(g==="image"){let x=y?`${y}.`:"";c.append(`${x}x`,"0"),c.append(`${x}y`,"0")}else y&&c.append(y,m)}}else{if(Ra(e))throw new Error('Cannot submit element that is not <form>, <button>, or <input type="submit|image">');i=sa,a=null,o=ia,d=e}return c&&o==="text/plain"&&(d=c,c=void 0),{action:a,method:i.toLowerCase(),encType:o,formData:c,body:d}}Object.getOwnPropertyNames(Object.prototype).sort().join("\0");function Xd(e,s){if(e===!1||e===null||typeof e>"u")throw new Error(s)}function U0(e,s,i,a){let o=typeof e=="string"?new URL(e,typeof window>"u"?"server://singlefetch/":window.location.origin):e;return i?o.pathname.endsWith("/")?o.pathname=`${o.pathname}_.${a}`:o.pathname=`${o.pathname}.${a}`:o.pathname==="/"?o.pathname=`_root.${a}`:s&&Vn(o.pathname,s)==="/"?o.pathname=`${Fs(s)}/_root.${a}`:o.pathname=`${Fs(o.pathname)}.${a}`,o}async function w2(e,s){if(e.id in s)return s[e.id];try{let i=await import(e.module);return s[e.id]=i,i}catch(i){return console.error(`Error loading route module \`${e.module}\`, reloading page...`),console.error(i),window.__reactRouterContext&&window.__reactRouterContext.isSpaMode,window.location.reload(),new Promise(()=>{})}}function k2(e){return e==null?!1:e.href==null?e.rel==="preload"&&typeof e.imageSrcSet=="string"&&typeof e.imageSizes=="string":typeof e.rel=="string"&&typeof e.href=="string"}async function N2(e,s,i){let a=await Promise.all(e.map(async o=>{let c=s.routes[o.route.id];if(c){let d=await w2(c,i);return d.links?d.links():[]}return[]}));return E2(a.flat(1).filter(k2).filter(o=>o.rel==="stylesheet"||o.rel==="preload").map(o=>o.rel==="stylesheet"?{...o,rel:"prefetch",as:"style"}:{...o,rel:"prefetch"}))}function om(e,s,i,a,o,c){let d=(p,y)=>i[y]?p.route.id!==i[y].route.id:!0,f=(p,y)=>{var g;return i[y].pathname!==p.pathname||((g=i[y].route.path)==null?void 0:g.endsWith("*"))&&i[y].params["*"]!==p.params["*"]};return c==="assets"?s.filter((p,y)=>d(p,y)||f(p,y)):c==="data"?s.filter((p,y)=>{var m;let g=a.routes[p.route.id];if(!g||!g.hasLoader)return!1;if(d(p,y)||f(p,y))return!0;if(p.route.shouldRevalidate){let x=p.route.shouldRevalidate({currentUrl:new URL(o.pathname+o.search+o.hash,window.origin),currentParams:((m=i[0])==null?void 0:m.params)||{},nextUrl:new URL(e,window.origin),nextParams:p.params,defaultShouldRevalidate:!0});if(typeof x=="boolean")return x}return!0}):[]}function S2(e,s,{includeHydrateFallback:i}={}){return b2(e.map(a=>{let o=s.routes[a.route.id];if(!o)return[];let c=[o.module];return o.clientActionModule&&(c=c.concat(o.clientActionModule)),o.clientLoaderModule&&(c=c.concat(o.clientLoaderModule)),i&&o.hydrateFallbackModule&&(c=c.concat(o.hydrateFallbackModule)),o.imports&&(c=c.concat(o.imports)),c}).flat(1))}function b2(e){return[...new Set(e)]}function C2(e){let s={},i=Object.keys(e).sort();for(let a of i)s[a]=e[a];return s}function E2(e,s){let i=new Set;return new Set(s),e.reduce((a,o)=>{let c=JSON.stringify(C2(o));return i.has(c)||(i.add(c),a.push({key:c,link:o})),a},[])}function Yd(){let e=k.useContext(Js);return Xd(e,"You must render this element inside a <DataRouterContext.Provider> element"),e}function _2(){let e=k.useContext(Pa);return Xd(e,"You must render this element inside a <DataRouterStateContext.Provider> element"),e}var Qd=k.createContext(void 0);Qd.displayName="FrameworkContext";function Ta(){let e=k.useContext(Qd);return Xd(e,"You must render this element inside a <HydratedRouter> element"),e}function M2(e,s){let i=k.useContext(Qd),[a,o]=k.useState(!1),[c,d]=k.useState(!1),{onFocus:f,onBlur:p,onMouseEnter:y,onMouseLeave:g,onTouchStart:m}=s,x=k.useRef(null);k.useEffect(()=>{if(e==="render"&&d(!0),e==="viewport"){let E=b=>{b.forEach(M=>{d(M.isIntersecting)})},C=new IntersectionObserver(E,{threshold:.5});return x.current&&C.observe(x.current),()=>{C.disconnect()}}},[e]),k.useEffect(()=>{if(a){let E=setTimeout(()=>{d(!0)},100);return()=>{clearTimeout(E)}}},[a]);let j=()=>{o(!0)},w=()=>{o(!1),d(!1)};return i?e!=="intent"?[c,x,{}]:[c,x,{onFocus:Ui(f,j),onBlur:Ui(p,w),onMouseEnter:Ui(y,j),onMouseLeave:Ui(g,w),onTouchStart:Ui(m,j)}]:[!1,x,{}]}function Ui(e,s){return i=>{e&&e(i),i.defaultPrevented||s(i)}}function z2({page:e,...s}){let i=Bv(),{nonce:a}=Ta(),{router:o}=Yd(),c=k.useMemo(()=>_0(o.routes,e,o.basename),[o.routes,e,o.basename]);return c?(s.nonce==null&&a&&(s={...s,nonce:a}),i?k.createElement(R2,{page:e,matches:c,...s}):k.createElement(T2,{page:e,matches:c,...s})):null}function P2(e){let{manifest:s,routeModules:i}=Ta(),[a,o]=k.useState([]);return k.useEffect(()=>{let c=!1;return N2(e,s,i).then(d=>{c||o(d)}),()=>{c=!0}},[e,s,i]),a}function R2({page:e,matches:s,...i}){let a=Gt(),{future:o}=Ta(),{basename:c}=Yd(),d=k.useMemo(()=>{if(e===a.pathname+a.search+a.hash)return[];let f=U0(e,c,o.v8_trailingSlashAwareDataRequests,"rsc"),p=!1,y=[];for(let g of s)typeof g.route.shouldRevalidate=="function"?p=!0:y.push(g.route.id);return p&&y.length>0&&f.searchParams.set("_routes",y.join(",")),[f.pathname+f.search]},[c,o.v8_trailingSlashAwareDataRequests,e,a,s]);return k.createElement(k.Fragment,null,d.map(f=>k.createElement("link",{key:f,rel:"prefetch",as:"fetch",href:f,...i})))}function T2({page:e,matches:s,...i}){let a=Gt(),{future:o,manifest:c,routeModules:d}=Ta(),{basename:f}=Yd(),{loaderData:p,matches:y}=_2(),g=k.useMemo(()=>om(e,s,y,c,a,"data"),[e,s,y,c,a]),m=k.useMemo(()=>om(e,s,y,c,a,"assets"),[e,s,y,c,a]),x=k.useMemo(()=>{if(e===a.pathname+a.search+a.hash)return[];let E=new Set,C=!1;if(s.forEach(M=>{var z;let S=c.routes[M.route.id];!S||!S.hasLoader||(!g.some(A=>A.route.id===M.route.id)&&M.route.id in p&&((z=d[M.route.id])!=null&&z.shouldRevalidate)||S.hasClientLoader?C=!0:E.add(M.route.id))}),E.size===0)return[];let b=U0(e,f,o.v8_trailingSlashAwareDataRequests,"data");return C&&E.size>0&&b.searchParams.set("_routes",s.filter(M=>E.has(M.route.id)).map(M=>M.route.id).join(",")),[b.pathname+b.search]},[f,o.v8_trailingSlashAwareDataRequests,p,a,c,g,s,e,d]),j=k.useMemo(()=>S2(m,c),[m,c]),w=P2(m);return k.createElement(k.Fragment,null,x.map(E=>k.createElement("link",{key:E,rel:"prefetch",as:"fetch",href:E,...i})),j.map(E=>k.createElement("link",{key:E,rel:"modulepreload",href:E,...i})),w.map(({key:E,link:C})=>k.createElement("link",{key:E,nonce:i.nonce,...C,crossOrigin:C.crossOrigin??i.crossOrigin})))}function L2(...e){return s=>{e.forEach(i=>{typeof i=="function"?i(s):i!=null&&(i.current=s)})}}var A2=typeof window<"u"&&typeof window.document<"u"&&typeof window.document.createElement<"u";try{A2&&(window.__reactRouterVersion="7.18.4")}catch{}function I2({basename:e,children:s,useTransitions:i,window:a}){let o=k.useRef();o.current==null&&(o.current=hv({window:a,v5Compat:!0}));let c=o.current,[d,f]=k.useState({action:c.action,location:c.location}),p=k.useCallback(y=>{i===!1?f(y):k.startTransition(()=>f(y))},[i]);return k.useLayoutEffect(()=>c.listen(p),[c,p]),k.createElement(d2,{basename:e,children:s,location:d.location,navigationType:d.action,navigator:c,useTransitions:i})}var Qr=k.forwardRef(function({onClick:s,discover:i="render",prefetch:a="none",relative:o,reloadDocument:c,replace:d,mask:f,state:p,target:y,to:g,preventScrollReset:m,viewTransition:x,defaultShouldRevalidate:j,...w},E){let{basename:C,navigator:b,useTransitions:M}=k.useContext(Ht),S=typeof g=="string"&&Hd.test(g),z=A0(g,C);g=z.to;let A=Qv(g,{relative:o}),I=Gt(),O=null;if(f){let W=za(f,[],I.mask?I.mask.pathname:"/",!0);C!=="/"&&(W.pathname=W.pathname==="/"?C:dn([C,W.pathname])),O=b.createHref(W)}let[R,V,te]=M2(a,w),G=F2(g,{replace:d,mask:f,state:p,target:y,preventScrollReset:m,relative:o,viewTransition:x,defaultShouldRevalidate:j,useTransitions:M});function ne(W){s&&s(W),W.defaultPrevented||G(W)}let Z=!(z.isExternal||c),P=k.createElement("a",{...w,...te,href:(Z?O:void 0)||z.absoluteURL||A,onClick:Z?ne:s,ref:L2(E,V),target:y,"data-discover":!S&&i==="render"?"true":void 0});return R&&!S?k.createElement(k.Fragment,null,P,k.createElement(z2,{page:A})):P});Qr.displayName="Link";var As=k.forwardRef(function({"aria-current":s="page",caseSensitive:i=!1,className:a="",end:o=!1,style:c,to:d,viewTransition:f,children:p,...y},g){let m=gl(d,{relative:y.relative}),x=Gt(),j=k.useContext(Pa),{navigator:w,basename:E}=k.useContext(Ht),C=j!=null&&W2(m)&&f===!0,b=w.encodeLocation?w.encodeLocation(m).pathname:m.pathname,M=x.pathname,S=j&&j.navigation&&j.navigation.location?j.navigation.location.pathname:null;i||(M=M.toLowerCase(),S=S?S.toLowerCase():null,b=b.toLowerCase()),S&&E&&(S=Vn(S,E)||S);const z=b!=="/"&&b.endsWith("/")?b.length-1:b.length;let A=M===b||!o&&M.startsWith(b)&&M.charAt(z)==="/",I=S!=null&&(S===b||!o&&S.startsWith(b)&&S.charAt(b.length)==="/"),O={isActive:A,isPending:I,isTransitioning:C},R=A?s:void 0,V;typeof a=="function"?V=a(O):V=[a,A?"active":null,I?"pending":null,C?"transitioning":null].filter(Boolean).join(" ");let te=typeof c=="function"?c(O):c;return k.createElement(Qr,{...y,"aria-current":R,className:V,ref:g,style:te,to:d,viewTransition:f},typeof p=="function"?p(O):p)});As.displayName="NavLink";var $2=k.forwardRef(({discover:e="render",fetcherKey:s,navigate:i,reloadDocument:a,replace:o,state:c,method:d=sa,action:f,onSubmit:p,relative:y,preventScrollReset:g,viewTransition:m,defaultShouldRevalidate:x,...j},w)=>{let{useTransitions:E}=k.useContext(Ht),C=B2(),b=V2(f,{relative:y}),M=d.toLowerCase()==="get"?"get":"post",S=typeof f=="string"&&Hd.test(f),z=A=>{if(p&&p(A),A.defaultPrevented)return;A.preventDefault();let I=A.nativeEvent.submitter,O=(I==null?void 0:I.getAttribute("formmethod"))||d,R=()=>C(I||A.currentTarget,{fetcherKey:s,method:O,navigate:i,replace:o,state:c,relative:y,preventScrollReset:g,viewTransition:m,defaultShouldRevalidate:x});E&&i!==!1?k.startTransition(()=>R()):R()};return k.createElement("form",{ref:w,method:M,action:b,onSubmit:a?p:z,...j,"data-discover":!S&&e==="render"?"true":void 0})});$2.displayName="Form";function D2(e){return`${e} must be used within a data router.  See https://reactrouter.com/en/main/routers/picking-a-router.`}function X0(e){let s=k.useContext(Js);return qe(s,D2(e)),s}function F2(e,{target:s,replace:i,mask:a,state:o,preventScrollReset:c,relative:d,viewTransition:f,defaultShouldRevalidate:p,useTransitions:y}={}){let g=Zt(),m=Gt(),x=gl(e,{relative:d});return k.useCallback(j=>{if(x2(j,s)){j.preventDefault();let w=i!==void 0?i:Yr(m)===Yr(x),E=()=>g(e,{replace:w,mask:a,state:o,preventScrollReset:c,relative:d,viewTransition:f,defaultShouldRevalidate:p});y?k.startTransition(()=>E()):E()}},[m,g,x,i,a,o,s,e,c,d,f,p,y])}function Y0(e){Dt(typeof URLSearchParams<"u","You cannot use the `useSearchParams` hook in a browser that does not support the URLSearchParams API. If you need to support Internet Explorer 11, we recommend you load a polyfill such as https://github.com/ungap/url-search-params.");let s=k.useRef(vd(e)),i=k.useRef(!1),a=Gt(),o=k.useMemo(()=>g2(a.search,i.current?null:s.current),[a.search]),c=Zt(),d=k.useCallback((f,p)=>{const y=vd(typeof f=="function"?f(new URLSearchParams(o)):f);i.current=!0,c("?"+y,p)},[c,o]);return[o,d]}var H2=0,O2=()=>`__${String(++H2)}__`;function B2(){let{router:e}=X0("useSubmit"),{basename:s}=k.useContext(Ht),i=l2(),a=e.fetch,o=e.navigate;return k.useCallback(async(c,d={})=>{let{action:f,method:p,encType:y,formData:g,body:m}=j2(c,s);if(d.navigate===!1){let x=d.fetcherKey||O2();await a(x,i,d.action||f,{defaultShouldRevalidate:d.defaultShouldRevalidate,preventScrollReset:d.preventScrollReset,formData:g,body:m,formMethod:d.method||p,formEncType:d.encType||y,flushSync:d.flushSync})}else await o(d.action||f,{defaultShouldRevalidate:d.defaultShouldRevalidate,preventScrollReset:d.preventScrollReset,formData:g,body:m,formMethod:d.method||p,formEncType:d.encType||y,replace:d.replace,state:d.state,fromRouteId:i,flushSync:d.flushSync,viewTransition:d.viewTransition})},[a,o,s,i])}function V2(e,{relative:s}={}){let{basename:i}=k.useContext(Ht),a=k.useContext(pn);qe(a,"useFormAction must be used inside a RouteContext");let[o]=a.matches.slice(-1),c={...gl(e||".",{relative:s})},d=Gt();if(e==null){c.search=d.search;let f=new URLSearchParams(c.search),p=f.getAll("index");if(p.some(g=>g==="")){f.delete("index"),p.filter(m=>m).forEach(m=>f.append("index",m));let g=f.toString();c.search=g?`?${g}`:""}}return(!e||e===".")&&o.route.index&&(c.search=c.search?c.search.replace(/^\?/,"?index&"):"?index"),i!=="/"&&(c.pathname=c.pathname==="/"?i:dn([i,c.pathname])),Yr(c)}function W2(e,{relative:s}={}){let i=k.useContext(D0);qe(i!=null,"`useViewTransitionState` must be used within `react-router-dom`'s `RouterProvider`.  Did you accidentally import `RouterProvider` from `react-router`?");let{basename:a}=X0("useViewTransitionState"),o=gl(e,{relative:s});if(!i.isTransitioning)return!1;let c=Vn(i.currentLocation.pathname,a)||i.currentLocation.pathname,d=Vn(i.nextLocation.pathname,a)||i.nextLocation.pathname;return pa(o.pathname,d)!=null||pa(o.pathname,c)!=null}C0();/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const q2=e=>e.replace(/([a-z0-9])([A-Z])/g,"$1-$2").toLowerCase(),Q0=(...e)=>e.filter((s,i,a)=>!!s&&s.trim()!==""&&a.indexOf(s)===i).join(" ").trim();/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */var U2={xmlns:"http://www.w3.org/2000/svg",width:24,height:24,viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:2,strokeLinecap:"round",strokeLinejoin:"round"};/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const X2=k.forwardRef(({color:e="currentColor",size:s=24,strokeWidth:i=2,absoluteStrokeWidth:a,className:o="",children:c,iconNode:d,...f},p)=>k.createElement("svg",{ref:p,...U2,width:s,height:s,stroke:e,strokeWidth:a?Number(i)*24/Number(s):i,className:Q0("lucide",o),...f},[...d.map(([y,g])=>k.createElement(y,g)),...Array.isArray(c)?c:[c]]));/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const re=(e,s)=>{const i=k.forwardRef(({className:a,...o},c)=>k.createElement(X2,{ref:c,iconNode:s,className:Q0(`lucide-${q2(e)}`,a),...o}));return i.displayName=`${e}`,i};/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const La=re("ArrowLeft",[["path",{d:"m12 19-7-7 7-7",key:"1l729n"}],["path",{d:"M19 12H5",key:"x3x0zl"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const la=re("ArrowRight",[["path",{d:"M5 12h14",key:"1ays0h"}],["path",{d:"m12 5 7 7-7 7",key:"xquz4c"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Y2=re("Bell",[["path",{d:"M10.268 21a2 2 0 0 0 3.464 0",key:"vwvbt9"}],["path",{d:"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326",key:"11g9vi"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Kd=re("Blocks",[["rect",{width:"7",height:"7",x:"14",y:"3",rx:"1",key:"6d4xhi"}],["path",{d:"M10 21V8a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5a1 1 0 0 0-1-1H3",key:"1fpvtg"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Aa=re("BookOpen",[["path",{d:"M12 7v14",key:"1akyts"}],["path",{d:"M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z",key:"ruj8y"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Q2=re("BookText",[["path",{d:"M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20",key:"k3hazp"}],["path",{d:"M8 11h8",key:"vwpz6n"}],["path",{d:"M8 7h6",key:"1f0q6e"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const yl=re("Bot",[["path",{d:"M12 8V4H8",key:"hb8ula"}],["rect",{width:"16",height:"12",x:"4",y:"8",rx:"2",key:"enze0r"}],["path",{d:"M2 14h2",key:"vft8re"}],["path",{d:"M20 14h2",key:"4cs60a"}],["path",{d:"M15 13v2",key:"1xurst"}],["path",{d:"M9 13v2",key:"rq6x2g"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const K2=re("Boxes",[["path",{d:"M2.97 12.92A2 2 0 0 0 2 14.63v3.24a2 2 0 0 0 .97 1.71l3 1.8a2 2 0 0 0 2.06 0L12 19v-5.5l-5-3-4.03 2.42Z",key:"lc1i9w"}],["path",{d:"m7 16.5-4.74-2.85",key:"1o9zyk"}],["path",{d:"m7 16.5 5-3",key:"va8pkn"}],["path",{d:"M7 16.5v5.17",key:"jnp8gn"}],["path",{d:"M12 13.5V19l3.97 2.38a2 2 0 0 0 2.06 0l3-1.8a2 2 0 0 0 .97-1.71v-3.24a2 2 0 0 0-.97-1.71L17 10.5l-5 3Z",key:"8zsnat"}],["path",{d:"m17 16.5-5-3",key:"8arw3v"}],["path",{d:"m17 16.5 4.74-2.85",key:"8rfmw"}],["path",{d:"M17 16.5v5.17",key:"k6z78m"}],["path",{d:"M7.97 4.42A2 2 0 0 0 7 6.13v4.37l5 3 5-3V6.13a2 2 0 0 0-.97-1.71l-3-1.8a2 2 0 0 0-2.06 0l-3 1.8Z",key:"1xygjf"}],["path",{d:"M12 8 7.26 5.15",key:"1vbdud"}],["path",{d:"m12 8 4.74-2.85",key:"3rx089"}],["path",{d:"M12 13.5V8",key:"1io7kd"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const G2=re("Braces",[["path",{d:"M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5c0 1.1.9 2 2 2h1",key:"ezmyqa"}],["path",{d:"M16 21h1a2 2 0 0 0 2-2v-5c0-1.1.9-2 2-2a2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1",key:"e1hn23"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Z2=re("BrainCircuit",[["path",{d:"M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z",key:"l5xja"}],["path",{d:"M9 13a4.5 4.5 0 0 0 3-4",key:"10igwf"}],["path",{d:"M6.003 5.125A3 3 0 0 0 6.401 6.5",key:"105sqy"}],["path",{d:"M3.477 10.896a4 4 0 0 1 .585-.396",key:"ql3yin"}],["path",{d:"M6 18a4 4 0 0 1-1.967-.516",key:"2e4loj"}],["path",{d:"M12 13h4",key:"1ku699"}],["path",{d:"M12 18h6a2 2 0 0 1 2 2v1",key:"105ag5"}],["path",{d:"M12 8h8",key:"1lhi5i"}],["path",{d:"M16 8V5a2 2 0 0 1 2-2",key:"u6izg6"}],["circle",{cx:"16",cy:"13",r:".5",key:"ry7gng"}],["circle",{cx:"18",cy:"3",r:".5",key:"1aiba7"}],["circle",{cx:"20",cy:"21",r:".5",key:"yhc1fs"}],["circle",{cx:"20",cy:"8",r:".5",key:"1e43v0"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const K0=re("Brain",[["path",{d:"M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z",key:"l5xja"}],["path",{d:"M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z",key:"ep3f8r"}],["path",{d:"M15 13a4.5 4.5 0 0 1-3-4 4.5 4.5 0 0 1-3 4",key:"1p4c4q"}],["path",{d:"M17.599 6.5a3 3 0 0 0 .399-1.375",key:"tmeiqw"}],["path",{d:"M6.003 5.125A3 3 0 0 0 6.401 6.5",key:"105sqy"}],["path",{d:"M3.477 10.896a4 4 0 0 1 .585-.396",key:"ql3yin"}],["path",{d:"M19.938 10.5a4 4 0 0 1 .585.396",key:"1qfode"}],["path",{d:"M6 18a4 4 0 0 1-1.967-.516",key:"2e4loj"}],["path",{d:"M19.967 17.484A4 4 0 0 1 18 18",key:"159ez6"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const G0=re("Bug",[["path",{d:"m8 2 1.88 1.88",key:"fmnt4t"}],["path",{d:"M14.12 3.88 16 2",key:"qol33r"}],["path",{d:"M9 7.13v-1a3.003 3.003 0 1 1 6 0v1",key:"d7y7pr"}],["path",{d:"M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6",key:"xs1cw7"}],["path",{d:"M12 20v-9",key:"1qisl0"}],["path",{d:"M6.53 9C4.6 8.8 3 7.1 3 5",key:"32zzws"}],["path",{d:"M6 13H2",key:"82j7cp"}],["path",{d:"M3 21c0-2.1 1.7-3.9 3.8-4",key:"4p0ekp"}],["path",{d:"M20.97 5c0 2.1-1.6 3.8-3.5 4",key:"18gb23"}],["path",{d:"M22 13h-4",key:"1jl80f"}],["path",{d:"M17.2 17c2.1.1 3.8 1.9 3.8 4",key:"k3fwyw"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const J2=re("CalendarCheck",[["path",{d:"M8 2v4",key:"1cmpym"}],["path",{d:"M16 2v4",key:"4m81vk"}],["rect",{width:"18",height:"18",x:"3",y:"4",rx:"2",key:"1hopcy"}],["path",{d:"M3 10h18",key:"8toen8"}],["path",{d:"m9 16 2 2 4-4",key:"19s6y9"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const ej=re("ChartColumn",[["path",{d:"M3 3v16a2 2 0 0 0 2 2h16",key:"c24i48"}],["path",{d:"M18 17V9",key:"2bz60n"}],["path",{d:"M13 17V5",key:"1frdt8"}],["path",{d:"M8 17v-3",key:"17ska0"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Z0=re("Check",[["path",{d:"M20 6 9 17l-5-5",key:"1gmf2c"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const J0=re("ChevronDown",[["path",{d:"m6 9 6 6 6-6",key:"qrunsl"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Gd=re("ChevronRight",[["path",{d:"m9 18 6-6-6-6",key:"mthhwq"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const tj=re("CircleAlert",[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["line",{x1:"12",x2:"12",y1:"8",y2:"12",key:"1pkeuh"}],["line",{x1:"12",x2:"12.01",y1:"16",y2:"16",key:"4dfq90"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const fn=re("CircleCheck",[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["path",{d:"m9 12 2 2 4-4",key:"dzmm74"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const nj=re("CircleDot",[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["circle",{cx:"12",cy:"12",r:"1",key:"41hilf"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const rj=re("CircleX",[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["path",{d:"m15 9-6 6",key:"1uzhvr"}],["path",{d:"m9 9 6 6",key:"z0biqf"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const sj=re("Clock",[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["polyline",{points:"12 6 12 12 16 14",key:"68esgv"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const ma=re("CloudUpload",[["path",{d:"M12 13v8",key:"1l5pq0"}],["path",{d:"M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242",key:"1pljnt"}],["path",{d:"m8 17 4-4 4 4",key:"1quai1"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const ij=re("Cloud",[["path",{d:"M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z",key:"p7xjir"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const ex=re("CodeXml",[["path",{d:"m18 16 4-4-4-4",key:"1inbqp"}],["path",{d:"m6 8-4 4 4 4",key:"15zrgr"}],["path",{d:"m14.5 4-5 16",key:"e7oirm"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const lj=re("Combine",[["path",{d:"M10 18H5a3 3 0 0 1-3-3v-1",key:"ru65g8"}],["path",{d:"M14 2a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2",key:"e30een"}],["path",{d:"M20 2a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2",key:"2ahx8o"}],["path",{d:"m7 21 3-3-3-3",key:"127cv2"}],["rect",{x:"14",y:"14",width:"8",height:"8",rx:"2",key:"1b0bso"}],["rect",{x:"2",y:"2",width:"8",height:"8",rx:"2",key:"1x09vl"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const oj=re("Contact",[["path",{d:"M16 2v2",key:"scm5qe"}],["path",{d:"M7 22v-2a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v2",key:"1waht3"}],["path",{d:"M8 2v2",key:"pbkmx"}],["circle",{cx:"12",cy:"11",r:"3",key:"itu57m"}],["rect",{x:"3",y:"4",width:"18",height:"18",rx:"2",key:"12vinp"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Hs=re("Copy",[["rect",{width:"14",height:"14",x:"8",y:"8",rx:"2",ry:"2",key:"17jyea"}],["path",{d:"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2",key:"zix9uf"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const nl=re("Database",[["ellipse",{cx:"12",cy:"5",rx:"9",ry:"3",key:"msslwz"}],["path",{d:"M3 5V19A9 3 0 0 0 21 19V5",key:"1wlel7"}],["path",{d:"M3 12A9 3 0 0 0 21 12",key:"mv7ke4"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const tx=re("Ellipsis",[["circle",{cx:"12",cy:"12",r:"1",key:"41hilf"}],["circle",{cx:"19",cy:"12",r:"1",key:"1wjl8i"}],["circle",{cx:"5",cy:"12",r:"1",key:"1pcz8c"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const aj=re("ExternalLink",[["path",{d:"M15 3h6v6",key:"1q9fwt"}],["path",{d:"M10 14 21 3",key:"gplh6r"}],["path",{d:"M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6",key:"a6xqqp"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const cj=re("EyeOff",[["path",{d:"M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49",key:"ct8e1f"}],["path",{d:"M14.084 14.158a3 3 0 0 1-4.242-4.242",key:"151rxh"}],["path",{d:"M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143",key:"13bj9a"}],["path",{d:"m2 2 20 20",key:"1ooewy"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const uj=re("Eye",[["path",{d:"M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0",key:"1nclc0"}],["circle",{cx:"12",cy:"12",r:"3",key:"1v7zrd"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Ia=re("FileDown",[["path",{d:"M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z",key:"1rqfz7"}],["path",{d:"M14 2v4a2 2 0 0 0 2 2h4",key:"tnqrlb"}],["path",{d:"M12 18v-6",key:"17g6i2"}],["path",{d:"m9 15 3 3 3-3",key:"1npd3o"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const dj=re("FileJson",[["path",{d:"M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z",key:"1rqfz7"}],["path",{d:"M14 2v4a2 2 0 0 0 2 2h4",key:"tnqrlb"}],["path",{d:"M10 12a1 1 0 0 0-1 1v1a1 1 0 0 1-1 1 1 1 0 0 1 1 1v1a1 1 0 0 0 1 1",key:"1oajmo"}],["path",{d:"M14 18a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1 1 1 0 0 1-1-1v-1a1 1 0 0 0-1-1",key:"mpwhp6"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const fj=re("FileSearch",[["path",{d:"M14 2v4a2 2 0 0 0 2 2h4",key:"tnqrlb"}],["path",{d:"M4.268 21a2 2 0 0 0 1.727 1H18a2 2 0 0 0 2-2V7l-5-5H6a2 2 0 0 0-2 2v3",key:"ms7g94"}],["path",{d:"m9 18-1.5-1.5",key:"1j6qii"}],["circle",{cx:"5",cy:"14",r:"3",key:"ufru5t"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const $a=re("FileSpreadsheet",[["path",{d:"M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z",key:"1rqfz7"}],["path",{d:"M14 2v4a2 2 0 0 0 2 2h4",key:"tnqrlb"}],["path",{d:"M8 13h2",key:"yr2amv"}],["path",{d:"M14 13h2",key:"un5t4a"}],["path",{d:"M8 17h2",key:"2yhykz"}],["path",{d:"M14 17h2",key:"10kma7"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const hj=re("FileStack",[["path",{d:"M21 7h-3a2 2 0 0 1-2-2V2",key:"9rb54x"}],["path",{d:"M21 6v6.5c0 .8-.7 1.5-1.5 1.5h-7c-.8 0-1.5-.7-1.5-1.5v-9c0-.8.7-1.5 1.5-1.5H17Z",key:"1059l0"}],["path",{d:"M7 8v8.8c0 .3.2.6.4.8.2.2.5.4.8.4H15",key:"16874u"}],["path",{d:"M3 12v8.8c0 .3.2.6.4.8.2.2.5.4.8.4H11",key:"k2ox98"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Wn=re("FileText",[["path",{d:"M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z",key:"1rqfz7"}],["path",{d:"M14 2v4a2 2 0 0 0 2 2h4",key:"tnqrlb"}],["path",{d:"M10 9H8",key:"b1mrlr"}],["path",{d:"M16 13H8",key:"t4e002"}],["path",{d:"M16 17H8",key:"z1uh3a"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const pj=re("FileUp",[["path",{d:"M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z",key:"1rqfz7"}],["path",{d:"M14 2v4a2 2 0 0 0 2 2h4",key:"tnqrlb"}],["path",{d:"M12 12v6",key:"3ahymv"}],["path",{d:"m15 15-3-3-3 3",key:"15xj92"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const mj=re("FlaskConical",[["path",{d:"M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2",key:"18mbvz"}],["path",{d:"M6.453 15h11.094",key:"3shlmq"}],["path",{d:"M8.5 2h7",key:"csnxdl"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const xj=re("GitBranch",[["line",{x1:"6",x2:"6",y1:"3",y2:"15",key:"17qcm7"}],["circle",{cx:"18",cy:"6",r:"3",key:"1h7g24"}],["circle",{cx:"6",cy:"18",r:"3",key:"fqmcym"}],["path",{d:"M18 9a9 9 0 0 1-9 9",key:"n2h4wq"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const gj=re("GitFork",[["circle",{cx:"12",cy:"18",r:"3",key:"1mpf1b"}],["circle",{cx:"6",cy:"6",r:"3",key:"1lh9wr"}],["circle",{cx:"18",cy:"6",r:"3",key:"1h7g24"}],["path",{d:"M18 9v2c0 .6-.4 1-1 1H7c-.6 0-1-.4-1-1V9",key:"1uq4wg"}],["path",{d:"M12 12v3",key:"158kv8"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const ti=re("Globe",[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["path",{d:"M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20",key:"13o1zl"}],["path",{d:"M2 12h20",key:"9i4pu4"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const yj=re("Hash",[["line",{x1:"4",x2:"20",y1:"9",y2:"9",key:"4lhtct"}],["line",{x1:"4",x2:"20",y1:"15",y2:"15",key:"vyu0kd"}],["line",{x1:"10",x2:"8",y1:"3",y2:"21",key:"1ggp8o"}],["line",{x1:"16",x2:"14",y1:"3",y2:"21",key:"weycgp"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const vj=re("Heading",[["path",{d:"M6 12h12",key:"8npq4p"}],["path",{d:"M6 20V4",key:"1w1bmo"}],["path",{d:"M18 20V4",key:"o2hl4u"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const vl=re("Headset",[["path",{d:"M3 11h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5Zm0 0a9 9 0 1 1 18 0m0 0v5a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3Z",key:"12oyoe"}],["path",{d:"M21 16v2a4 4 0 0 1-4 4h-5",key:"1x7m43"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const nx=re("Hourglass",[["path",{d:"M5 22h14",key:"ehvnwv"}],["path",{d:"M5 2h14",key:"pdyrp9"}],["path",{d:"M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22",key:"1d314k"}],["path",{d:"M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2",key:"1vvvr6"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const rx=re("KeyRound",[["path",{d:"M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z",key:"1s6t7t"}],["circle",{cx:"16.5",cy:"7.5",r:".5",fill:"currentColor",key:"w0ekpg"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const jj=re("LayoutGrid",[["rect",{width:"7",height:"7",x:"3",y:"3",rx:"1",key:"1g98yp"}],["rect",{width:"7",height:"7",x:"14",y:"3",rx:"1",key:"6d4xhi"}],["rect",{width:"7",height:"7",x:"14",y:"14",rx:"1",key:"nxv5o0"}],["rect",{width:"7",height:"7",x:"3",y:"14",rx:"1",key:"1bb6yr"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const wj=re("LayoutTemplate",[["rect",{width:"18",height:"7",x:"3",y:"3",rx:"1",key:"f1a2em"}],["rect",{width:"9",height:"7",x:"3",y:"14",rx:"1",key:"jqznyg"}],["rect",{width:"5",height:"7",x:"16",y:"14",rx:"1",key:"q5h2i8"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const kj=re("Lightbulb",[["path",{d:"M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5",key:"1gvzjb"}],["path",{d:"M9 18h6",key:"x1upvd"}],["path",{d:"M10 22h4",key:"ceow96"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const sx=re("Link2",[["path",{d:"M9 17H7A5 5 0 0 1 7 7h2",key:"8i5ue5"}],["path",{d:"M15 7h2a5 5 0 1 1 0 10h-2",key:"1b9ql8"}],["line",{x1:"8",x2:"16",y1:"12",y2:"12",key:"1jonct"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Nj=re("ListChecks",[["path",{d:"m3 17 2 2 4-4",key:"1jhpwq"}],["path",{d:"m3 7 2 2 4-4",key:"1obspn"}],["path",{d:"M13 6h8",key:"15sg57"}],["path",{d:"M13 12h8",key:"h98zly"}],["path",{d:"M13 18h8",key:"oe0vm4"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const jr=re("LoaderCircle",[["path",{d:"M21 12a9 9 0 1 1-6.219-8.56",key:"13zald"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Sj=re("Megaphone",[["path",{d:"m3 11 18-5v12L3 14v-3z",key:"n962bs"}],["path",{d:"M11.6 16.8a3 3 0 1 1-5.8-1.6",key:"1yl0tm"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const bj=re("MessageCircleWarning",[["path",{d:"M7.9 20A9 9 0 1 0 4 16.1L2 22Z",key:"vv11sd"}],["path",{d:"M12 8v4",key:"1got3b"}],["path",{d:"M12 16h.01",key:"1drbdi"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Xo=re("MessageCircle",[["path",{d:"M7.9 20A9 9 0 1 0 4 16.1L2 22Z",key:"vv11sd"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Cj=re("MessageSquarePlus",[["path",{d:"M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",key:"1lielz"}],["path",{d:"M12 7v6",key:"lw1j43"}],["path",{d:"M9 10h6",key:"9gxzsh"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Ej=re("MessageSquareReply",[["path",{d:"M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",key:"1lielz"}],["path",{d:"m10 7-3 3 3 3",key:"1eugdv"}],["path",{d:"M17 13v-1a2 2 0 0 0-2-2H7",key:"ernfh3"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const ix=re("MessageSquareText",[["path",{d:"M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",key:"1lielz"}],["path",{d:"M13 8H7",key:"14i4kc"}],["path",{d:"M17 12H7",key:"16if0g"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const lx=re("MessageSquare",[["path",{d:"M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",key:"1lielz"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const ox=re("MessagesSquare",[["path",{d:"M14 9a2 2 0 0 1-2 2H6l-4 4V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2z",key:"p1xzt8"}],["path",{d:"M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1",key:"1cx29u"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const _j=re("Network",[["rect",{x:"16",y:"16",width:"6",height:"6",rx:"1",key:"4q2zg0"}],["rect",{x:"2",y:"16",width:"6",height:"6",rx:"1",key:"8cvhb9"}],["rect",{x:"9",y:"2",width:"6",height:"6",rx:"1",key:"1egb70"}],["path",{d:"M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3",key:"1jsf9p"}],["path",{d:"M12 12V8",key:"2874zd"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Mj=re("NotebookPen",[["path",{d:"M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.4",key:"re6nr2"}],["path",{d:"M2 6h4",key:"aawbzj"}],["path",{d:"M2 10h4",key:"l0bgd4"}],["path",{d:"M2 14h4",key:"1gsvsf"}],["path",{d:"M2 18h4",key:"1bu2t1"}],["path",{d:"M21.378 5.626a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z",key:"pqwjuv"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const zj=re("PackageSearch",[["path",{d:"M21 10V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l2-1.14",key:"e7tb2h"}],["path",{d:"m7.5 4.27 9 5.15",key:"1c824w"}],["polyline",{points:"3.29 7 12 12 20.71 7",key:"ousv84"}],["line",{x1:"12",x2:"12",y1:"22",y2:"12",key:"a4e8g8"}],["circle",{cx:"18.5",cy:"15.5",r:"2.5",key:"b5zd12"}],["path",{d:"M20.27 17.27 22 19",key:"1l4muz"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Pj=re("PencilLine",[["path",{d:"M12 20h9",key:"t2du7b"}],["path",{d:"M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z",key:"1ykcvy"}],["path",{d:"m15 5 3 3",key:"1w25hb"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Rj=re("Pencil",[["path",{d:"M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z",key:"1a8usu"}],["path",{d:"m15 5 4 4",key:"1mk7zo"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Zd=re("Play",[["polygon",{points:"6 3 20 12 6 21 6 3",key:"1oa8hb"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Tj=re("Plug",[["path",{d:"M12 22v-5",key:"1ega77"}],["path",{d:"M9 8V2",key:"14iosj"}],["path",{d:"M15 8V2",key:"18g5xt"}],["path",{d:"M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z",key:"osxo6l"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const ot=re("Plus",[["path",{d:"M5 12h14",key:"1ays0h"}],["path",{d:"M12 5v14",key:"s699le"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Lj=re("Puzzle",[["path",{d:"M15.39 4.39a1 1 0 0 0 1.68-.474 2.5 2.5 0 1 1 3.014 3.015 1 1 0 0 0-.474 1.68l1.683 1.682a2.414 2.414 0 0 1 0 3.414L19.61 15.39a1 1 0 0 1-1.68-.474 2.5 2.5 0 1 0-3.014 3.015 1 1 0 0 1 .474 1.68l-1.683 1.682a2.414 2.414 0 0 1-3.414 0L8.61 19.61a1 1 0 0 0-1.68.474 2.5 2.5 0 1 1-3.014-3.015 1 1 0 0 0 .474-1.68l-1.683-1.682a2.414 2.414 0 0 1 0-3.414L4.39 8.61a1 1 0 0 1 1.68.474 2.5 2.5 0 1 0 3.014-3.015 1 1 0 0 1-.474-1.68l1.683-1.682a2.414 2.414 0 0 1 3.414 0z",key:"w46dr5"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const ax=re("RectangleEllipsis",[["rect",{width:"20",height:"12",x:"2",y:"6",rx:"2",key:"9lu3g6"}],["path",{d:"M12 12h.01",key:"1mp3jc"}],["path",{d:"M17 12h.01",key:"1m0b6t"}],["path",{d:"M7 12h.01",key:"eqddd0"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const cx=re("RefreshCw",[["path",{d:"M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8",key:"v9h5vc"}],["path",{d:"M21 3v5h-5",key:"1q7to0"}],["path",{d:"M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16",key:"3uifl3"}],["path",{d:"M8 16H3v5",key:"1cv678"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Aj=re("Repeat",[["path",{d:"m17 2 4 4-4 4",key:"nntrym"}],["path",{d:"M3 11v-1a4 4 0 0 1 4-4h14",key:"84bu3i"}],["path",{d:"m7 22-4-4 4-4",key:"1wqhfi"}],["path",{d:"M21 13v1a4 4 0 0 1-4 4H3",key:"1rx37r"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Ij=re("Rocket",[["path",{d:"M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z",key:"m3kijz"}],["path",{d:"m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z",key:"1fmvmk"}],["path",{d:"M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0",key:"1f8sc4"}],["path",{d:"M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5",key:"qeys4"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const ux=re("RotateCcw",[["path",{d:"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8",key:"1357e3"}],["path",{d:"M3 3v5h5",key:"1xhq8a"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const $j=re("Ruler",[["path",{d:"M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z",key:"icamh8"}],["path",{d:"m14.5 12.5 2-2",key:"inckbg"}],["path",{d:"m11.5 9.5 2-2",key:"fmmyf7"}],["path",{d:"m8.5 6.5 2-2",key:"vc6u1g"}],["path",{d:"m17.5 15.5 2-2",key:"wo5hmg"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const qn=re("Search",[["circle",{cx:"11",cy:"11",r:"8",key:"4ej97u"}],["path",{d:"m21 21-4.3-4.3",key:"1qie3q"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Da=re("Send",[["path",{d:"M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z",key:"1ffxy3"}],["path",{d:"m21.854 2.147-10.94 10.939",key:"12cjpa"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Dj=re("SeparatorHorizontal",[["line",{x1:"3",x2:"21",y1:"12",y2:"12",key:"10d38w"}],["polyline",{points:"8 8 12 4 16 8",key:"zo8t4w"}],["polyline",{points:"16 16 12 20 8 16",key:"1oyrid"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Fj=re("Server",[["rect",{width:"20",height:"8",x:"2",y:"2",rx:"2",ry:"2",key:"ngkwjq"}],["rect",{width:"20",height:"8",x:"2",y:"14",rx:"2",ry:"2",key:"iecqi9"}],["line",{x1:"6",x2:"6.01",y1:"6",y2:"6",key:"16zg32"}],["line",{x1:"6",x2:"6.01",y1:"18",y2:"18",key:"nzw8ys"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Fa=re("Settings2",[["path",{d:"M20 7h-9",key:"3s1dr2"}],["path",{d:"M14 17H5",key:"gfn3mx"}],["circle",{cx:"17",cy:"17",r:"3",key:"18b49y"}],["circle",{cx:"7",cy:"7",r:"3",key:"dfmy0x"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Jd=re("Settings",[["path",{d:"M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z",key:"1qme2f"}],["circle",{cx:"12",cy:"12",r:"3",key:"1v7zrd"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const dx=re("ShieldCheck",[["path",{d:"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z",key:"oel41y"}],["path",{d:"m9 12 2 2 4-4",key:"dzmm74"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const fx=re("Shield",[["path",{d:"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z",key:"oel41y"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Os=re("Sparkles",[["path",{d:"M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z",key:"4pj2yx"}],["path",{d:"M20 3v4",key:"1olli1"}],["path",{d:"M22 5h-4",key:"1gvqau"}],["path",{d:"M4 17v2",key:"vumght"}],["path",{d:"M5 18H3",key:"zchphs"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Hj=re("Split",[["path",{d:"M16 3h5v5",key:"1806ms"}],["path",{d:"M8 3H3v5",key:"15dfkv"}],["path",{d:"M12 22v-8.3a4 4 0 0 0-1.172-2.872L3 3",key:"1qrqzj"}],["path",{d:"m15 9 6-6",key:"ko1vev"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const am=re("Star",[["path",{d:"M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z",key:"r04s7s"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const hx=re("Table2",[["path",{d:"M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18",key:"gugj83"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Oj=re("Table",[["path",{d:"M12 3v18",key:"108xh3"}],["rect",{width:"18",height:"18",x:"3",y:"3",rx:"2",key:"afitv7"}],["path",{d:"M3 9h18",key:"1pudct"}],["path",{d:"M3 15h18",key:"5xshup"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Bj=re("Target",[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["circle",{cx:"12",cy:"12",r:"6",key:"1vlfrh"}],["circle",{cx:"12",cy:"12",r:"2",key:"1c9p78"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const px=re("ThumbsDown",[["path",{d:"M17 14V2",key:"8ymqnk"}],["path",{d:"M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z",key:"m61m77"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const ef=re("ThumbsUp",[["path",{d:"M7 10v12",key:"1qc93n"}],["path",{d:"M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z",key:"emmmcr"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Vj=re("TicketPlus",[["path",{d:"M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z",key:"qn84l0"}],["path",{d:"M9 12h6",key:"1c52cq"}],["path",{d:"M12 9v6",key:"199k2o"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const xa=re("Trash2",[["path",{d:"M3 6h18",key:"d0wm0j"}],["path",{d:"M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6",key:"4alrt4"}],["path",{d:"M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2",key:"v07s0e"}],["line",{x1:"10",x2:"10",y1:"11",y2:"17",key:"1uufr5"}],["line",{x1:"14",x2:"14",y1:"11",y2:"17",key:"xtxkd"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Wj=re("TrendingUp",[["polyline",{points:"22 7 13.5 15.5 8.5 10.5 2 17",key:"126l90"}],["polyline",{points:"16 7 22 7 22 13",key:"kwv8wd"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Bs=re("TriangleAlert",[["path",{d:"m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3",key:"wmoenq"}],["path",{d:"M12 9v4",key:"juzpu7"}],["path",{d:"M12 17h.01",key:"p32p05"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const mx=re("Type",[["polyline",{points:"4 7 4 4 20 4 20 7",key:"1nosan"}],["line",{x1:"9",x2:"15",y1:"20",y2:"20",key:"swin9y"}],["line",{x1:"12",x2:"12",y1:"4",y2:"20",key:"1tx1rr"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const qj=re("Upload",[["path",{d:"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4",key:"ih7n3h"}],["polyline",{points:"17 8 12 3 7 8",key:"t8dd8p"}],["line",{x1:"12",x2:"12",y1:"3",y2:"15",key:"widbto"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const xx=re("Users",[["path",{d:"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2",key:"1yyitq"}],["circle",{cx:"9",cy:"7",r:"4",key:"nufk8"}],["path",{d:"M22 21v-2a4 4 0 0 0-3-3.87",key:"kshegd"}],["path",{d:"M16 3.13a4 4 0 0 1 0 7.75",key:"1da9ce"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Uj=re("Variable",[["path",{d:"M8 21s-4-3-4-9 4-9 4-9",key:"uto9ud"}],["path",{d:"M16 3s4 3 4 9-4 9-4 9",key:"4w2vsq"}],["line",{x1:"15",x2:"9",y1:"9",y2:"15",key:"f7djnv"}],["line",{x1:"9",x2:"15",y1:"9",y2:"15",key:"1shsy8"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Ha=re("WandSparkles",[["path",{d:"m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72",key:"ul74o6"}],["path",{d:"m14 7 3 3",key:"1r5n42"}],["path",{d:"M5 6v4",key:"ilb8ba"}],["path",{d:"M19 14v4",key:"blhpug"}],["path",{d:"M10 2v2",key:"7u0qdc"}],["path",{d:"M7 8H3",key:"zfb6yr"}],["path",{d:"M21 16h-4",key:"1cnmox"}],["path",{d:"M11 3H9",key:"1obp7u"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const gx=re("Workflow",[["rect",{width:"8",height:"8",x:"3",y:"3",rx:"2",key:"by2w9f"}],["path",{d:"M7 11v4a2 2 0 0 0 2 2h4",key:"xkn7yn"}],["rect",{width:"8",height:"8",x:"13",y:"13",rx:"2",key:"1cgmvn"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const jl=re("Wrench",[["path",{d:"M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z",key:"cbrjhi"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Yn=re("X",[["path",{d:"M18 6 6 18",key:"1bl5f8"}],["path",{d:"m6 6 12 12",key:"d8bk6v"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Xj=re("Zap",[["path",{d:"M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z",key:"1xq2db"}]]),Yj={BookOpen:Aa,BrainCircuit:Z2,CalendarCheck:J2,Contact:oj,Database:nl,FileDown:Ia,FileStack:hj,FileText:Wn,Globe:ti,Headset:vl,Heading:vj,Megaphone:Sj,MessagesSquare:ox,Network:_j,NotebookPen:Mj,PackageSearch:zj,Ruler:$j,Send:Da,SeparatorHorizontal:Dj,ShieldCheck:dx,Sparkles:Os,Table:Oj,Target:Bj,TicketPlus:Vj};function Kt({name:e,size:s=18}){const i=Yj[e]??Os;return n.jsx(i,{size:s,"aria-hidden":"true"})}function On({icon:e,color:s,size:i="md"}){const a=i==="sm"?15:i==="lg"?22:19;return n.jsx("span",{className:`avatar-tile ${i==="md"?"":i}`,style:{background:s},children:n.jsx(Kt,{name:e,size:a})})}function le({tone:e="",children:s}){return n.jsx("span",{className:`tag ${e}`,children:s})}function Pe({on:e,onChange:s,label:i}){return n.jsx("button",{type:"button",role:"switch","aria-checked":e,"aria-label":i,className:`switch ${e?"on":""}`,onClick:()=>s(!e)})}const yx=k.createContext({on:!1,toggle:()=>{}});function Qj({children:e}){const[s,i]=k.useState(()=>localStorage.getItem("zs-annotate")==="1"),a=k.useCallback(()=>i(o=>(localStorage.setItem("zs-annotate",o?"0":"1"),!o)),[]);return n.jsx(yx.Provider,{value:{on:s,toggle:a},children:e})}const vx=()=>k.useContext(yx),Kj={ready:"后端已有",partial:"后端部分",todo:"需新开发"};function De({s:e,note:s}){const{on:i}=vx();return i?n.jsxs("span",{className:`dev-note ${e}`,title:s,children:[Kj[e],s?` · ${s}`:""]}):null}const jx=k.createContext(()=>{});function Gj({children:e}){const[s,i]=k.useState([]),a=k.useCallback(o=>{const c=Date.now()+Math.random();i(d=>[...d,{id:c,text:o}]),window.setTimeout(()=>i(d=>d.filter(f=>f.id!==c)),2400)},[]);return n.jsxs(jx.Provider,{value:a,children:[e,n.jsx("div",{className:"toast-wrap","aria-live":"polite",children:s.map(o=>n.jsx("div",{className:"toast",children:o.text},o.id))})]})}const Je=()=>k.useContext(jx);function wx(e,s){k.useEffect(()=>{if(!e)return;const i=a=>{a.key==="Escape"&&s()};return document.addEventListener("keydown",i),()=>document.removeEventListener("keydown",i)},[e,s])}function Un({open:e,title:s,onClose:i,children:a,footer:o,wide:c,icon:d}){wx(e,i);const f=k.useRef(null);return k.useEffect(()=>{var p;e&&((p=f.current)==null||p.focus())},[e]),e?n.jsx("div",{className:"overlay",onMouseDown:p=>{p.target===p.currentTarget&&i()},children:n.jsxs("div",{className:`modal ${c?"wide":""}`,role:"dialog","aria-modal":"true","aria-label":s,tabIndex:-1,ref:f,children:[n.jsxs("div",{className:"modal-head",children:[d,n.jsx("h3",{children:s}),n.jsx("button",{className:"btn ghost sm icon","aria-label":"关闭",onClick:i,children:n.jsx(Yn,{size:16})})]}),n.jsx("div",{className:"modal-body",children:a}),o?n.jsx("div",{className:"modal-foot",children:o}):null]})}):null}function tf({open:e,title:s,onClose:i,children:a,footer:o}){return wx(e,i),e?n.jsxs(n.Fragment,{children:[n.jsx("div",{className:"overlay",style:{background:"rgba(16,24,40,.18)"},onMouseDown:i}),n.jsxs("aside",{className:"drawer",role:"dialog","aria-modal":"true",children:[n.jsxs("div",{className:"modal-head",style:{borderBottom:"1px solid var(--border)",paddingBottom:14},children:[n.jsx("h3",{children:s}),n.jsx("button",{className:"btn ghost sm icon","aria-label":"关闭",onClick:i,children:n.jsx(Yn,{size:16})})]}),n.jsx("div",{className:"modal-body",style:{flex:1,paddingTop:16},children:a}),o?n.jsx("div",{className:"modal-foot",children:o}):null]})]}):null}function ae({label:e,required:s,hint:i,children:a}){return n.jsxs("div",{className:"form-item",children:[n.jsxs("div",{className:"field-label",children:[e,s?n.jsx("span",{className:"req",children:"*"}):null,i?n.jsx("span",{className:"hint",children:i}):null]}),a]})}function rt({value:e,min:s,max:i,step:a=1,onChange:o,suffix:c}){return n.jsxs("div",{className:"slider-row",children:[n.jsx("input",{className:"range",type:"range",min:s,max:i,step:a,value:e,onChange:d=>o(Number(d.target.value))}),n.jsxs("div",{className:"row",style:{flex:"none"},children:[n.jsx("input",{className:"input sm",type:"number",min:s,max:i,step:a,value:e,onChange:d=>o(Number(d.target.value))}),c?n.jsx("span",{className:"faint",children:c}):null]})]})}const Zj=[{to:"/workbench",label:"工作台",icon:jj},{to:"/apps",label:"应用",icon:Kd},{to:"/knowledge",label:"知识库",icon:nl},{to:"/tools",label:"工具",icon:jl},{to:"/insights",label:"看板",icon:ej}];function Sn({children:e,bare:s}){const{on:i,toggle:a}=vx(),{pathname:o}=Gt();return n.jsxs("div",{className:"shell",children:[n.jsxs("nav",{className:"nav","aria-label":"主导航",children:[n.jsx("div",{className:"nav-logo",title:"知枢 AI 应用中台",style:{marginBottom:4},children:"枢"}),n.jsxs("span",{className:"tag orange",style:{height:"auto",fontSize:10,lineHeight:1.3,padding:"2px 5px",marginBottom:12,textAlign:"center",whiteSpace:"normal"},title:"所有业务数据、报告内容、统计数字均为演示用的虚构数据",children:[window.__hubLive?"已连接":"原型",n.jsx("br",{}),window.__hubLive?((window.__hubUser&&window.__hubUser.roleLabel)||""):"示例数据"]}),Zj.map(({to:c,label:d,icon:f})=>n.jsxs(As,{to:c,className:()=>`nav-item ${o.startsWith(c)?"active":""}`,children:[n.jsx(f,{size:20,"aria-hidden":"true"}),n.jsx("span",{children:d})]},c)),n.jsx("div",{className:"nav-spacer"}),n.jsxs("button",{className:`nav-item ${i?"active":""}`,onClick:a,title:"评审用：显示每个功能的后端就绪度",children:[i?n.jsx(uj,{size:18}):n.jsx(cj,{size:18}),n.jsx("span",{children:"开发标注"})]}),n.jsxs(As,{to:"/settings",className:()=>`nav-item ${o.startsWith("/settings")?"active":""}`,children:[n.jsx(Jd,{size:18}),n.jsx("span",{children:"设置"})]}),n.jsx(window.HubBell,{}),n.jsx("button",{type:"button",className:"nav-avatar",title:(window.__hubUser?window.__hubUser.name+" · "+window.__hubUser.roleLabel+"，点击退出":"周敏 · 管理员"),onClick:()=>window.__hubLogout&&window.__hubLogout(),style:{border:0,padding:0,cursor:"pointer"},children:(window.__hubUser&&window.__hubUser.name||"周").slice(0,1)})]}),n.jsx("main",{className:`main ${s?"bare":""}`,children:e})]})}const Vr=[{key:"report",name:"报告撰写",desc:"行业研究、经营分析、项目周报",color:"#3370ff"},{key:"service",name:"智能客服",desc:"产品咨询、售后政策、订单问题",color:"#12b76a"},{key:"review",name:"制度与合同审校",desc:"合同风险、制度合规、条款比对",color:"#f79009"},{key:"marketing",name:"营销内容",desc:"多渠道文案、活动方案、销售话术",color:"#dd2590"},{key:"office",name:"办公提效",desc:"会议纪要、邮件、制度问答",color:"#7a5af8"}],an=[{id:"app-service",name:"智能客服助手",desc:"7×24 回答产品使用、售后政策与订单问题，可查询订单、创建工单，复杂问题自动转人工。",type:"agent",scene:"service",status:"published",icon:"Headset",color:"#12b76a",version:"v12",owner:"客服中心 · 周敏",updatedAt:"今天 10:42",knowledge:["kb-product","kb-aftersale"],model:"DeepSeek-V3.2",stats:{runs7d:8642,users7d:2310,satisfaction:92,hitRate:88},opening:"您好，我是知枢智能客服。可以帮您解答产品使用、售后政策，或查询订单进度。",suggestions:["设备无法开机怎么办？","退货运费谁承担？","帮我查一下订单 SO20261024017","发票怎么开？"]},{id:"app-report",name:"行业研究报告撰写",desc:"输入主题与受众，检索研究库生成大纲，确认后分章节撰写并附引用，可导出 Word。",type:"chatflow",scene:"report",status:"published",icon:"FileText",color:"#3370ff",version:"v5",owner:"战略部 · 李想",updatedAt:"昨天 18:20",knowledge:["kb-research"],model:"Qwen3-Max",stats:{runs7d:312,users7d:64,satisfaction:87,hitRate:91},opening:"告诉我报告主题、读者和篇幅，我会先给出大纲供你确认。",suggestions:["2026 年储能行业竞争格局分析","华东区域 Q3 经营分析报告"]},{id:"app-contract",name:"合同风险审校",desc:"上传合同，自动识别合同类型，对照公司法务条款库逐条比对，输出风险清单与修改建议。",type:"chatflow",scene:"review",status:"testing",icon:"ShieldCheck",color:"#f79009",version:"v3",owner:"法务部 · 王律",updatedAt:"10-25 16:03",knowledge:["kb-legal","kb-policy"],model:"DeepSeek-R1",stats:{runs7d:128,users7d:21,satisfaction:81,hitRate:84},opening:"请上传需要审校的合同（PDF / Word），我会输出风险清单。"},{id:"app-policy",name:"制度问答助手",desc:"基于公司制度库回答报销、请假、采购等流程问题，每个回答都附制度原文出处。",type:"simple",scene:"office",status:"published",icon:"BookOpen",color:"#7a5af8",version:"v8",owner:"人力行政部 · 陈晨",updatedAt:"10-24 09:12",knowledge:["kb-policy"],model:"DeepSeek-V3.2",stats:{runs7d:1904,users7d:612,satisfaction:90,hitRate:93},opening:"有关报销、请假、差旅、采购的问题都可以问我。",suggestions:["差旅住宿标准是多少？","年假可以跨年使用吗？","采购超过 5 万需要几级审批？"]},{id:"app-marketing",name:"多渠道营销文案",desc:"填写产品、卖点和渠道，一次生成公众号、小红书、朋友圈等多版本文案。",type:"simple",scene:"marketing",status:"published",icon:"Megaphone",color:"#dd2590",version:"v4",owner:"市场部 · 赵一",updatedAt:"10-22 14:30",knowledge:["kb-product","kb-sales"],model:"Qwen3-Max",stats:{runs7d:486,users7d:58,satisfaction:85,hitRate:0},opening:"告诉我产品、核心卖点和要发布的渠道，我会为每个渠道各写一版。",suggestions:["ES-200 储能柜，主打削峰填谷省电费，发公众号和小红书"]},{id:"app-sales",name:"销售话术教练",desc:"模拟客户异议，基于成交案例库给出应对话术，并评估销售回答质量。",type:"agent",scene:"marketing",status:"draft",icon:"Target",color:"#0e9384",owner:"销售运营 · 孙亮",updatedAt:"10-21 11:05",knowledge:["kb-sales"],model:"DeepSeek-V3.2",stats:{runs7d:0,users7d:0,satisfaction:0,hitRate:0}},{id:"app-weekly",name:"项目周报生成",desc:"汇总本周工作记录与项目进度，按公司模板生成周报并识别风险项。",type:"chatflow",scene:"report",status:"draft",icon:"CalendarCheck",color:"#3370ff",owner:"PMO · 刘洋",updatedAt:"10-20 17:48",knowledge:[],model:"Qwen3-Max",stats:{runs7d:0,users7d:0,satisfaction:0,hitRate:0}},{id:"app-minutes",name:"会议纪要整理",desc:"粘贴会议转写稿，提炼结论、待办与负责人，输出标准纪要格式。",type:"simple",scene:"office",status:"published",icon:"NotebookPen",color:"#7a5af8",version:"v2",owner:"总裁办 · 何静",updatedAt:"10-18 10:00",knowledge:[],model:"DeepSeek-V3.2",stats:{runs7d:233,users7d:41,satisfaction:89,hitRate:0},opening:"把会议转写稿粘贴给我，我会整理出结论、待办事项和负责人。",suggestions:["整理 10-24 产品评审会纪要"]}],jt={simple:{name:"简易应用",desc:"提示词 + 知识库 + 表单，几分钟配置完成",color:"purple",tag:"简易"},chatflow:{name:"Chat Flow",desc:"可视化编排多步骤流程，支持分支、循环和人工确认",color:"blue",tag:"Chat Flow"},agent:{name:"Agent",desc:"模型自主规划并调用工具，适合开放式任务",color:"teal",tag:"Agent"},workflow:{name:"Workflow",desc:"从定时、Webhook 或文件开始的工作流，不收对话里的用户问题",color:"blue",tag:"Workflow"},custom:{name:"定制应用",desc:"组合平台模型、知识库与清洗工具，搭配垂类专属交互界面的专业产品",color:"teal",tag:"定制应用"}},jd={published:{name:"已发布",tone:"green"},testing:{name:"评测中",tone:"orange"},draft:{name:"草稿",tone:""}},Oa=[{id:"kb-product",name:"产品手册与 FAQ",desc:"全系列产品说明书、常见问题与故障排查",type:"general",color:"#12b76a",owner:"客服中心",collections:46,chunks:3218,embedding:"bge-m3",updatedAt:"今天 09:30",health:"ok",usedBy:["app-service","app-marketing"]},{id:"kb-aftersale",name:"售后服务政策",desc:"退换货、保修、运费与发票政策",type:"qa",color:"#0e9384",owner:"客服中心",collections:12,chunks:486,embedding:"bge-m3",updatedAt:"今天 08:12",health:"building",usedBy:["app-service"]},{id:"kb-research",name:"行业研究库",desc:"券商研报、行业白皮书、内部调研纪要",type:"general",color:"#3370ff",owner:"战略部",collections:128,chunks:15420,embedding:"text-embedding-v4",updatedAt:"昨天 21:05",health:"ok",usedBy:["app-report"]},{id:"kb-legal",name:"法务条款库",desc:"标准合同模板、条款红线与历史审校意见",type:"general",color:"#f79009",owner:"法务部",collections:64,chunks:2741,embedding:"bge-m3",updatedAt:"10-25 15:40",health:"warn",usedBy:["app-contract"]},{id:"kb-policy",name:"公司制度库",desc:"人事、财务、采购、行政等管理制度",type:"feishu",color:"#7a5af8",owner:"人力行政部",collections:38,chunks:1265,embedding:"bge-m3",updatedAt:"10-24 09:00",health:"ok",usedBy:["app-policy","app-contract"]},{id:"kb-sales",name:"销售案例与话术",desc:"成交案例复盘、客户异议应对、竞品对比",type:"table",color:"#dd2590",owner:"销售运营",collections:20,chunks:932,embedding:"bge-m3",updatedAt:"10-21 10:20",health:"ok",usedBy:["app-marketing","app-sales"]}],Ki={general:{name:"通用知识库",desc:"上传文件、网页或文本，按切块策略构建索引"},qa:{name:"问答对知识库",desc:"以问题-答案为单位，适合 FAQ 和客服"},table:{name:"表格知识库",desc:"Excel / CSV 按行索引，保留表头语义"},web:{name:"网站同步",desc:"输入站点地址，定时抓取并增量更新"},feishu:{name:"飞书知识库",desc:"绑定飞书知识空间，自动同步文档变更"}},ga=[{id:"c1",kbId:"kb-product",name:"智能储能柜 ES-200 用户手册 V3.2.pdf",source:"file",ext:"pdf",method:"heading",chunks:186,size:"8.4 MB",status:"ready",updatedAt:"今天 09:30",tags:["ES-200","用户手册"]},{id:"c2",kbId:"kb-product",name:"常见问题 FAQ 2026Q3.xlsx",source:"qa_csv",ext:"xlsx",method:"table_row",chunks:412,size:"326 KB",status:"ready",updatedAt:"今天 09:12",tags:["FAQ"]},{id:"c3",kbId:"kb-product",name:"故障代码速查表.docx",source:"file",ext:"docx",method:"auto",chunks:96,size:"1.2 MB",status:"ready",updatedAt:"昨天 16:44",tags:["故障排查"]},{id:"c4",kbId:"kb-product",name:"help.example.com/docs/app",source:"web",ext:"web",method:"auto",chunks:264,size:"58 页",status:"indexing",progress:62,updatedAt:"今天 10:05",tags:["帮助中心"]},{id:"c5",kbId:"kb-product",name:"家用光伏逆变器 PV-5K 安装指南.pdf",source:"file",ext:"pdf",method:"parent_child",chunks:148,size:"12.6 MB",status:"ready",updatedAt:"10-25 11:20",tags:["PV-5K","安装"]},{id:"c6",kbId:"kb-product",name:"售前产品参数对比（扫描件）.pdf",source:"file",ext:"pdf",method:"page",chunks:0,size:"22.1 MB",status:"failed",error:"第 7–12 页为图片，未配置 OCR 模型",updatedAt:"10-25 10:02",tags:[]},{id:"c7",kbId:"kb-product",name:"新品上市口径说明",source:"text",ext:"txt",method:"semantic",chunks:14,size:"6.2 千字",status:"ready",updatedAt:"10-24 17:30",tags:["口径"]},{id:"c8",kbId:"kb-product",name:"经销商培训手册.docx",source:"file",ext:"docx",method:"qa",chunks:0,size:"3.4 MB",status:"queued",updatedAt:"今天 10:20",tags:[]}],Jj={"kb-aftersale":["售后服务政策 V2.1.docx","退换货 FAQ.xlsx","保修条款汇编.pdf","发票开具说明.md"],"kb-research":["2026 储能行业年度报告.pdf","工商业储能经济性测算.xlsx","海外储能市场追踪.pdf","research.example.com/weekly","专家访谈纪要 10-18.docx"],"kb-legal":["标准采购合同模板 V4.docx","采购合同条款红线.xlsx","历史审校意见汇编 2025.pdf","销售合同模板 V3.docx","扫描版框架协议（2019）.pdf"],"kb-policy":["差旅费用管理办法（2026 修订）.pdf","员工手册 2026.docx","采购管理制度.pdf","考勤与休假制度","报销流程说明.md"],"kb-sales":["成交案例复盘 2026H1.xlsx","客户异议应对手册.docx","竞品对比表.xlsx","大客户拜访话术.pdf"]},rl=[{key:"auto",name:"智能分块",desc:"识别标题和段落结构，自动递归切分到合适长度",bestFor:"大多数文档，推荐默认",icon:"Sparkles",backend:"ready"},{key:"heading",name:"按标题层级",desc:"按 Markdown / Word 的 H1–H3 切分，每块保留标题路径",bestFor:"手册、制度、规范",icon:"Heading",backend:"todo"},{key:"separator",name:"自定义分隔符",desc:"按指定符号切分，如空行、### 或「第X条」",bestFor:"格式规整的条款、清单",icon:"SeparatorHorizontal",backend:"partial"},{key:"fixed",name:"固定长度",desc:"按 Token 数和重叠量机械切分",bestFor:"无结构的长文本、转写稿",icon:"Ruler",backend:"ready"},{key:"parent_child",name:"父子分块",desc:"小块用于精准召回，命中后返回所在大块作为上下文",bestFor:"长篇研报、技术文档",icon:"Network",backend:"ready"},{key:"semantic",name:"语义分块",desc:"由模型按主题完整性切分，逐字保留原文",bestFor:"主题跳跃的长文、访谈纪要",icon:"BrainCircuit",needsLlm:!0,backend:"ready"},{key:"qa",name:"问答对拆分",desc:"由模型从文档中提取「问题-答案」，按问答对索引",bestFor:"FAQ、客服、培训材料",icon:"MessagesSquare",needsLlm:!0,backend:"todo"},{key:"page",name:"按页切分",desc:"PDF / PPT 一页一块，保留页码和版面",bestFor:"幻灯片、扫描件、图表多的报告",icon:"FileStack",backend:"todo"},{key:"table_row",name:"表格按行",desc:"Excel / CSV 每行一块，表头作为每行的上下文",bestFor:"参数表、价格表、FAQ 表格",icon:"Table",backend:"partial"}],Vs=Object.fromEntries(rl.map(e=>[e.key,e.name])),kx=`# 售后服务政策 V2.1

## 第一章 总则

第一条 为规范公司产品售后服务，保障客户合法权益，制定本政策。本政策适用于公司销售的全部储能及光伏产品。

第二条 售后服务遵循「首问负责、限时响应、闭环回访」原则。客服人员应在 2 小时内响应客户诉求，48 小时内给出处理方案。

\x3C!-- page -->

## 第二章 退换货

第三条 客户自签收之日起 7 日内，产品无人为损坏且包装完整的，可申请无理由退货。退货运费由客户承担，产品质量问题除外。

第四条 自签收之日起 15 日内出现非人为性能故障的，客户可选择换货或维修。换货产生的往返运费由公司承担。

第五条 定制类产品、已激活的软件授权不适用无理由退货。

\x3C!-- page -->

## 第三章 保修

第六条 储能柜整机保修 5 年，电芯保修 10 年或 6000 次循环（以先到者为准）。光伏逆变器整机保修 5 年，可付费延保至 10 年。

第七条 以下情形不在保修范围内：未按说明书安装使用；私自拆机或改装；不可抗力造成的损坏。

## 第四章 发票

第八条 客户可在订单完成后 90 日内申请开具增值税专用发票或普通发票，电子发票将于 3 个工作日内发送至预留邮箱。`,Nx=`型号,额定功率,电池容量,质保,参考价
ES-200,100 kW,215 kWh,5 年,¥ 268,000
ES-100,50 kW,107 kWh,5 年,¥ 149,000
PV-5K,5 kW,—,5 年（可延保至 10 年）,¥ 6,800
PV-10K,10 kW,—,5 年（可延保至 10 年）,¥ 11,500`,ew=[{q:"退货运费由谁承担？",a:"7 日内无理由退货的运费由客户承担；若因产品质量问题退货，运费由公司承担。"},{q:"多久内可以无理由退货？",a:"自签收之日起 7 日内，产品无人为损坏且包装完整即可申请。"},{q:"换货的运费谁出？",a:"签收 15 日内出现非人为性能故障选择换货的，往返运费由公司承担。"},{q:"储能柜保修多久？",a:"整机保修 5 年，电芯保修 10 年或 6000 次循环，以先到者为准。"},{q:"逆变器可以延保吗？",a:"光伏逆变器整机保修 5 年，可付费延保至 10 年。"},{q:"哪些情况不保修？",a:"未按说明书安装使用、私自拆机或改装、不可抗力造成的损坏不在保修范围内。"},{q:"多久内可以申请发票？",a:"订单完成后 90 日内可申请增值税专用发票或普通发票。"},{q:"电子发票多久能收到？",a:"3 个工作日内发送至预留邮箱。"}],Sx=[{id:"k1",index:1,title:"1 产品概述 > 1.1 适用范围",content:"ES-200 智能储能柜适用于工商业园区削峰填谷、需量管理与应急备电场景。额定功率 100 kW，电池容量 215 kWh，支持 1–8 台并机扩容。",tokens:86,indexes:[{type:"default",text:"默认索引（正文）"},{type:"question",text:"ES-200 适合哪些场景？"},{type:"question",text:"ES-200 最多可以几台并机？"}],hits:132},{id:"k2",index:2,title:"2 安装要求 > 2.1 环境条件",content:"安装环境温度 -20℃～50℃，相对湿度 ≤95%（无凝露），海拔 ≤2000 m。设备四周预留不小于 1 m 的检修通道，顶部预留 0.5 m 散热空间。禁止安装在易燃易爆或腐蚀性气体环境中。",tokens:112,indexes:[{type:"default",text:"默认索引（正文）"},{type:"summary",text:"安装环境温湿度、海拔、通道与禁装环境要求"}],hits:87},{id:"k3",index:3,title:"3 开机与调试 > 3.2 首次开机",content:"首次开机前请确认：① 直流侧与交流侧断路器均处于断开状态；② 接地电阻 ≤4 Ω；③ BMS 通讯线连接正确。依次闭合直流断路器、交流断路器，在触摸屏选择「系统自检」，自检通过后进入运行模式。",tokens:138,indexes:[{type:"default",text:"默认索引（正文）"},{type:"question",text:"储能柜无法开机怎么办？"},{type:"question",text:"首次开机步骤是什么？"}],hits:241},{id:"k4",index:4,title:"5 故障处理 > 5.1 常见故障代码",content:`E01 电池过温：检查散热风道是否堵塞，环境温度是否超过 50℃。
E02 绝缘阻抗低：检查直流线缆绝缘层是否破损。
E07 BMS 通讯中断：检查 CAN 通讯线及终端电阻。`,tokens:104,indexes:[{type:"default",text:"默认索引（正文）"},{type:"custom",text:"E01 E02 E07 报警 故障码"}],hits:318},{id:"k5",index:5,title:"6 维护保养 > 6.1 定期巡检",content:"建议每季度进行一次巡检：清洁进风口滤网，检查线缆端子是否松动，记录电芯电压一致性。电芯压差超过 50 mV 时应执行均衡维护。",tokens:78,indexes:[{type:"default",text:"默认索引（正文）"}],hits:45},{id:"k6",index:6,title:"7 质保说明",content:"整机保修 5 年，电芯保修 10 年或 6000 次循环（以先到者为准）。保修期内非人为损坏免费维修，保修期外按备件价格收费。",tokens:70,indexes:[{type:"default",text:"默认索引（正文）"},{type:"question",text:"ES-200 保修几年？"}],hits:166}],Kr=[{name:"DeepSeek-V3.2",provider:"DeepSeek",type:"LLM",ctx:"128K",status:"ok",tags:["工具调用","默认对话"]},{name:"DeepSeek-R1",provider:"DeepSeek",type:"LLM",ctx:"128K",status:"ok",tags:["推理"]},{name:"Qwen3-Max",provider:"通义千问",type:"LLM",ctx:"256K",status:"ok",tags:["长文写作","工具调用"]},{name:"Qwen-VL-Max",provider:"通义千问",type:"视觉",ctx:"32K",status:"ok",tags:["OCR","图片理解"]},{name:"bge-m3",provider:"本地部署",type:"Embedding",ctx:"8K",status:"ok",tags:["1024 维"]},{name:"text-embedding-v4",provider:"通义千问",type:"Embedding",ctx:"8K",status:"ok",tags:["1536 维"]},{name:"bge-reranker-v2-m3",provider:"本地部署",type:"Rerank",ctx:"8K",status:"warn",tags:["重排"]}],ya=[{id:"t-order",name:"订单查询",kind:"HTTP",desc:"按订单号查询物流与状态（ERP 接口）",icon:"PackageSearch",color:"#3370ff",calls:1284,status:"ok"},{id:"t-ticket",name:"创建售后工单",kind:"HTTP",desc:"在工单系统创建维修 / 退换货工单",icon:"TicketPlus",color:"#f79009",calls:312,status:"ok"},{id:"t-crm",name:"客户档案查询",kind:"HTTP",desc:"查询 CRM 中的客户等级与历史购买",icon:"Contact",color:"#7a5af8",calls:640,status:"ok"},{id:"t-feishu",name:"飞书消息通知",kind:"MCP",desc:"向指定群 / 人发送飞书消息卡片",icon:"Send",color:"#0e9384",calls:96,status:"ok"},{id:"t-search",name:"联网搜索",kind:"系统",desc:"实时检索公开网页信息",icon:"Globe",color:"#12b76a",calls:455,status:"ok"},{id:"t-word",name:"导出 Word 文档",kind:"系统",desc:"把 Markdown 按公司模板转为 .docx",icon:"FileDown",color:"#3370ff",calls:188,status:"ok"},{id:"t-sql",name:"经营数据查询",kind:"工作流插件",desc:"自然语言转 SQL 查询 BI 数仓（只读）",icon:"Database",color:"#dd2590",calls:74,status:"beta"}],wd=[{id:"l1",app:"app-service",user:"访客 3f2a",channel:"官网嵌入",question:"储能柜报 E07 是什么问题？",turns:4,time:"10:41",feedback:"good",status:"ok",tokens:3120,cites:2},{id:"l2",app:"app-service",user:"张先生",channel:"企业微信",question:"帮我查一下订单 SO20261024017 到哪了",turns:2,time:"10:36",feedback:"",status:"ok",tokens:1860,cites:0},{id:"l3",app:"app-service",user:"访客 9c1e",channel:"官网嵌入",question:"你们和 X 品牌比哪个更便宜",turns:3,time:"10:22",feedback:"bad",status:"handoff",tokens:2410,cites:0},{id:"l4",app:"app-policy",user:"研发部 · 黄磊",channel:"工作台",question:"出差深圳住宿标准是多少",turns:1,time:"10:15",feedback:"good",status:"ok",tokens:980,cites:1},{id:"l5",app:"app-report",user:"战略部 · 李想",channel:"工作台",question:"2026 年储能行业竞争格局分析",turns:6,time:"09:58",feedback:"good",status:"ok",tokens:48210,cites:14},{id:"l6",app:"app-service",user:"访客 77ab",channel:"官网嵌入",question:"PV-5K 能不能接 48V 电池",turns:2,time:"09:40",feedback:"",status:"nohit",tokens:1120,cites:0},{id:"l7",app:"app-contract",user:"法务部 · 王律",channel:"工作台",question:"《年度框架采购合同-华东》审校",turns:2,time:"09:21",feedback:"good",status:"ok",tokens:22840,cites:9}],tw=[{q:"PV-5K 能不能接 48V 电池",count:17,app:"智能客服助手",kb:"产品手册与 FAQ"},{q:"海外订单的保修政策",count:11,app:"智能客服助手",kb:"售后服务政策"},{q:"异地办公的通讯补贴标准",count:8,app:"制度问答助手",kb:"公司制度库"},{q:"框架合同里的价格调整机制",count:5,app:"合同风险审校",kb:"法务条款库"}];function Wr(e){const s=an.find(i=>i.id===e);if(s)return s;const a=window.__hubAppNames&&window.__hubAppNames[e];return {id:e||"",name:a||"应用",desc:"",type:"simple",scene:"office",status:"draft",icon:"Sparkles",color:"#94a3b8",version:"",owner:"",knowledge:[],model:"",stats:{runs7d:0,users7d:0,satisfaction:null}}}function Ws(e){return Oa.find(s=>s.id===e)||{id:e||"",name:"知识库",desc:"",type:"general",color:"#3370ff",collections:0,chunks:0,embedding:"—",updatedAt:"",health:"empty",usedBy:[]}}const nw={file:"智能储能柜 ES-200 用户手册 V3.2.pdf",title:"5 故障处理 > 5.1 常见故障代码",content:"E07 BMS 通讯中断：检查 CAN 通讯线及终端电阻。",score:.94},rw={file:"售后服务政策 V2.1.docx",title:"第二章 退换货 > 第三条",content:"客户自签收之日起 7 日内，产品无人为损坏且包装完整的，可申请无理由退货。退货运费由客户承担，产品质量问题除外。",score:.91},sw={file:"差旅费用管理办法（2026 修订）.pdf",title:"第四章 住宿标准 > 第十二条",content:"一线城市（北京、上海、广州、深圳）住宿标准：经理级及以下 500 元/晚，总监级 700 元/晚。",score:.89};function iw(e,s){const i=s.toLowerCase();return e==="app-service"||e==="app-sales"?/so\d{6,}|订单/.test(i)?{steps:[{kind:"think",name:"规划",detail:"用户想查询订单进度，需要调用订单查询工具",ms:420},{kind:"tool",name:"订单查询",detail:'{"order_no":"SO20261024017"} → 已发货，顺丰 SF1428893021，预计 10-28 送达',ms:860}],content:`帮您查到了：订单 **SO20261024017**（ES-100 储能柜 ×1）已于 10 月 25 日发货。

- 承运：顺丰速运，运单号 SF1428893021
- 当前位置：杭州转运中心
- 预计送达：10 月 28 日（周二）

设备送达后，安装工程师会在 24 小时内联系您预约上门安装。还有其他可以帮您的吗？`,citations:[]}:/比|便宜|竞品|价格/.test(i)?{steps:[{kind:"kb",name:"知识库搜索",detail:"产品手册与 FAQ · 未找到相关度 ≥ 0.4 的内容",ms:310},{kind:"handoff",name:"转人工",detail:"命中规则「竞品比价」，已转接售前顾问，排队 1 人",ms:120}],content:"竞品比价涉及具体项目报价，我已为您转接售前顾问，预计 1 分钟内接入。您也可以留下联系方式，顾问会在工作时间内回电。",citations:[],handoff:!0}:/退|运费/.test(i)?{steps:[{kind:"kb",name:"知识库搜索",detail:"售后服务政策 · 召回 3 条，Rerank 后保留 1 条",ms:380}],content:`退货运费分两种情况：

1. **7 天无理由退货**：签收 7 日内、产品无人为损坏且包装完整，可以退货，**运费由您承担**；
2. **质量问题退货**：运费由我们承担。

另外，签收 15 日内出现非人为性能故障选择换货的，往返运费也由我们承担。[1]`,citations:[rw]}:{steps:[{kind:"think",name:"规划",detail:"故障代码类问题，使用混合检索查询产品手册",ms:380},{kind:"kb",name:"知识库搜索",detail:"产品手册与 FAQ · 混合检索召回 6 条，Rerank 后保留 2 条",ms:520}],content:`**E07 表示 BMS 通讯中断**，即电池管理系统与主控之间的 CAN 通讯断开。可以按以下步骤排查：[1]

1. 检查 CAN 通讯线两端插头是否松动；
2. 确认通讯线末端的 120 Ω 终端电阻已接入；
3. 断电 5 分钟后重新上电，观察是否复现。

如果仍然报警，我可以帮您**创建售后工单**，安排工程师上门检测。`,citations:[nw]}:e==="app-policy"?{steps:[{kind:"kb",name:"知识库搜索",detail:"公司制度库 · 召回 4 条，Rerank 后保留 1 条",ms:340}],content:`深圳属于一线城市，住宿标准为：[1]

| 职级 | 标准 |
|---|---|
| 经理级及以下 | 500 元/晚 |
| 总监级 | 700 元/晚 |

超标部分需在差旅系统中填写说明，并由部门负责人审批。`,citations:[sw]}:e==="app-marketing"?{steps:[{kind:"kb",name:"知识库搜索",detail:"产品手册与 FAQ · 召回产品卖点 3 条",ms:300}],content:`**【公众号版】**
标题：一台储能柜，让工厂电费降三成
ES-200 智能储能柜，215 kWh 大容量、1–8 台灵活并机……

**【小红书版】**
工厂老板都在问的「削峰填谷」到底是啥？⚡️ 我们实测了 3 个月……

**【朋友圈版】**
峰谷电价差拉大，储能回本周期缩短到 4 年以内。ES-200，现在咨询享免费测算。`,citations:[]}:{steps:[{kind:"think",name:"生成",detail:"直接调用模型生成",ms:600}],content:`已收到。这是根据你的输入生成的结果示例：

1. 结论一：……
2. 结论二：……
3. 待办：……（负责人：张三，截止 10-31）`,citations:[]}}function Xi(e,s){return e.split(/(\*\*[^*]+\*\*|\[\d+\])/g).filter(Boolean).map((i,a)=>i.startsWith("**")?n.jsx("strong",{children:i.slice(2,-2)},`${s}-${a}`):/^\[\d+\]$/.test(i)?n.jsx("sup",{children:i},`${s}-${a}`):i)}function bx({text:e}){const s=e.split(`
`),i=[];let a=0;for(;a<s.length;){const o=s[a],c=`l${a}`;if(o.startsWith("|")){const f=[];for(;a<s.length&&s[a].startsWith("|");)/^\|[\s|:-]+\|$/.test(s[a])||f.push(s[a].split("|").slice(1,-1).map(g=>g.trim())),a+=1;const[p,...y]=f;i.push(n.jsxs("table",{children:[n.jsx("thead",{children:n.jsx("tr",{children:p.map((g,m)=>n.jsx("th",{children:Xi(g,`${c}h${m}`)},m))})}),n.jsx("tbody",{children:y.map((g,m)=>n.jsx("tr",{children:g.map((x,j)=>n.jsx("td",{children:Xi(x,`${c}${m}${j}`)},j))},m))})]},c));continue}if(/^(\d+\.|-)\s/.test(o)){const f=/^\d+\./.test(o),p=[];for(;a<s.length&&/^(\d+\.|-)\s/.test(s[a]);)p.push(s[a].replace(/^(\d+\.|-)\s/,"")),a+=1;const y=f?"ol":"ul";i.push(n.jsx(y,{style:{margin:"6px 0",paddingLeft:20},children:p.map((g,m)=>n.jsx("li",{children:Xi(g,`${c}${m}`)},m))},c));continue}const d=o.match(/^(#{1,3})\s+(.+)/);if(d){const f=`h${d[1].length}`;i.push(n.jsx(f,{children:Xi(d[2],c)},c))}else o.trim()&&i.push(n.jsx("p",{style:{margin:"4px 0"},children:Xi(o,c)},c));a+=1}return n.jsx("div",{className:"doc",style:{lineHeight:1.75},children:i})}const cm={kb:n.jsx(Aa,{size:13,color:"#12b76a"}),tool:n.jsx(jl,{size:13,color:"#3370ff"}),think:n.jsx(K0,{size:13,color:"#7a5af8"}),node:n.jsx(Gd,{size:13}),handoff:n.jsx(vl,{size:13,color:"#f79009"})};function lw(){const e=k.useRef();return k.useEffect(()=>()=>window.clearInterval(e.current),[]),(s,i)=>{let a=0;window.clearInterval(e.current),e.current=window.setInterval(()=>{a=Math.min(s.length,a+6),i(s.slice(0,a),a>=s.length),a>=s.length&&window.clearInterval(e.current)},24)}}function Cx({steps:e,defaultOpen:s=!1}){const[i,a]=k.useState(s);return n.jsxs("div",{style:{marginBottom:8},children:[n.jsxs("button",{className:"tool-step",onClick:()=>a(!i),children:[i?n.jsx(J0,{size:13}):n.jsx(Gd,{size:13}),e.map(o=>n.jsxs("span",{className:"row",style:{gap:3},children:[cm[o.kind],o.name]},o.name)),n.jsxs("span",{className:"faint",children:["· ",(e.reduce((o,c)=>o+c.ms,0)/1e3).toFixed(1),"s"]})]}),i?n.jsx("div",{className:"col",style:{gap:4,marginTop:6,paddingLeft:8,borderLeft:"2px solid var(--border)"},children:e.map(o=>n.jsxs("div",{style:{fontSize:12},children:[n.jsxs("span",{className:"row",style:{gap:4,fontWeight:500},children:[cm[o.kind],o.name,n.jsxs("span",{className:"faint",children:[o.ms," ms"]})]}),n.jsx("div",{className:"muted mono",style:{marginLeft:17,whiteSpace:"pre-wrap"},children:o.detail})]},o.name))}):null]})}function nf({app:e,debug:s=!1,title:i}){var b;const a=Je(),o=lw(),[c,d]=k.useState([]),[f,p]=k.useState(""),[y,g]=k.useState(!1),[m,x]=k.useState(null),[j,w]=k.useState({}),E=k.useRef(null);k.useEffect(()=>{var M;(M=E.current)==null||M.scrollTo({top:E.current.scrollHeight})},[c]);const C=M=>{if(!M.trim()||y)return;if(window.__hubAsk){window.__hubAsk(e,M,{setMessages:d,setDraft:p,setBusy:g});return}const S=iw(e.id,M),z=Date.now();d(I=>[...I,{id:z-1,role:"user",content:M},{id:z,role:"bot",content:"",steps:S.steps,citations:S.citations,handoff:S.handoff}]),p(""),g(!0);const A=S.steps.reduce((I,O)=>I+O.ms,0);window.setTimeout(()=>o(S.content,(I,O)=>{d(R=>R.map(V=>V.id===z?{...V,content:I,done:O}:V)),O&&g(!1)}),Math.min(A,1400))};return n.jsxs("div",{className:"chat",children:[i!==void 0?n.jsxs("div",{className:"row",style:{padding:"12px 16px",borderBottom:"1px solid var(--border)"},children:[i,n.jsx("span",{className:"grow"}),n.jsxs("button",{className:"btn ghost sm",onClick:()=>d([]),children:[n.jsx(ux,{size:14}),"清空"]})]}):null,n.jsxs("div",{className:"chat-scroll",ref:E,children:[e.opening?n.jsxs("div",{className:"msg",children:[n.jsx("span",{className:"who",style:{background:e.color},children:n.jsx(Kt,{name:e.icon,size:16})}),n.jsxs("div",{children:[n.jsx("div",{className:"bubble",children:e.opening}),(b=e.suggestions)!=null&&b.length&&!c.length?n.jsx("div",{className:"suggest",style:{marginTop:10},children:e.suggestions.map(M=>n.jsx("button",{onClick:()=>C(M),children:M},M))}):null]})]}):null,c.map(M=>{var S,z,A;return M.role==="user"?n.jsxs("div",{className:"msg user",children:[n.jsx("span",{className:"who",style:{background:"#ffd8b5",color:"#93370d",fontSize:13,fontWeight:600},children:"周"}),n.jsx("div",{className:"bubble",children:M.content})]},M.id):n.jsxs("div",{className:"msg",children:[n.jsx("span",{className:"who",style:{background:e.color},children:n.jsx(Kt,{name:e.icon,size:16})}),n.jsxs("div",{style:{maxWidth:"min(680px, 86%)"},children:[(S=M.steps)!=null&&S.length?n.jsx(Cx,{steps:M.steps,defaultOpen:s}):null,n.jsxs("div",{className:"bubble",style:{maxWidth:"100%",whiteSpace:"normal"},children:[M.content?n.jsx(bx,{text:M.content}):n.jsx("span",{className:"typing muted",children:(z=M.steps)!=null&&z.length?`正在${M.steps[M.steps.length-1].name}`:"思考中"}),M.done&&((A=M.citations)!=null&&A.length)?n.jsxs("div",{className:"msg-meta",style:{borderTop:"1px dashed var(--border)",paddingTop:8},children:[n.jsx("span",{className:"faint",children:"引用"}),M.citations.map((I,O)=>n.jsxs("button",{className:"cite",onClick:()=>x(I),children:["[",O+1,"] ",I.file]},I.title))]}):null]}),M.done?n.jsxs("div",{className:"row",style:{marginTop:6,gap:2},children:[M.handoff?n.jsxs("span",{className:"tag orange",style:{marginRight:6},children:[n.jsx(vl,{size:12}),"已转人工"]}):null,n.jsx("button",{className:`btn ghost sm icon ${j[M.id]==="up"?"active":""}`,"aria-label":"有帮助",onClick:()=>{w({...j,[M.id]:"up"}),(window.__hubFeedback?window.__hubFeedback(M,"up",a):a("感谢反馈"))},children:n.jsx(ef,{size:14,color:j[M.id]==="up"?"#3370ff":void 0})}),n.jsx("button",{className:"btn ghost sm icon","aria-label":"没帮助",onClick:()=>{w({...j,[M.id]:"down"}),(window.__hubFeedback?window.__hubFeedback(M,"down",a):a("已记下"))},children:n.jsx(px,{size:14,color:j[M.id]==="down"?"#f04438":void 0})}),s?n.jsxs("span",{className:"faint",style:{marginLeft:8},children:["1,284 tokens · ",e.model]}):null]}):null]})]},M.id)})]}),window.__hubStartForm?n.jsx(window.__hubStartForm,{app:e}):null,n.jsxs("form",{className:"composer",onSubmit:M=>{M.preventDefault(),C(f)},children:[n.jsx("textarea",{rows:1,value:f,placeholder:s?"输入问题调试当前配置（未发布）":"输入你的问题，Enter 发送",onChange:M=>p(M.target.value),onKeyDown:M=>{M.key==="Enter"&&!M.shiftKey&&!M.nativeEvent.isComposing&&(M.preventDefault(),C(f))}}),n.jsx("button",{className:"btn primary icon",disabled:!f.trim()||y,"aria-label":"发送",children:n.jsx(Da,{size:15})})]}),n.jsx(tf,{open:!!m,title:"引用来源",onClose:()=>x(null),children:m?n.jsxs("div",{className:"col",style:{gap:12},children:[n.jsxs("div",{className:"row",children:[n.jsx(yl,{size:16,className:"muted"}),n.jsx("strong",{children:m.file})]}),n.jsxs("div",{className:"faint",children:[m.title," · 相关度 ",m.score]}),n.jsx("div",{className:"chunk-card",children:n.jsx("div",{className:"body",children:m.content})}),n.jsx("button",{className:"btn",style:{alignSelf:"flex-start"},children:"在知识库中打开"})]}):null})]})}function Qt({icon:e,title:s,extra:i,children:a,defaultOpen:o=!0}){const[c,d]=k.useState(o);return n.jsxs("section",{style:{borderBottom:"1px solid var(--border)",padding:"14px 0"},children:[n.jsxs("div",{className:"row",style:{cursor:"pointer"},onClick:()=>d(!c),children:[n.jsx("span",{style:{color:"var(--primary)",display:"flex"},children:e}),n.jsx("strong",{className:"grow",children:s}),n.jsx("span",{onClick:f=>f.stopPropagation(),children:i}),n.jsx(J0,{size:15,className:"muted",style:{transform:c?"none":"rotate(-90deg)",transition:"transform .15s"}})]}),c?n.jsx("div",{style:{marginTop:12},children:a}):null]})}function Ex({value:e,toolCalling:s}){const[i,a]=k.useState(.3),[o,c]=k.useState(2e3),[d,f]=k.useState(!1);return n.jsxs(n.Fragment,{children:[n.jsxs("div",{className:"row",children:[n.jsx("select",{className:"select grow",defaultValue:e,children:Kr.filter(p=>p.type==="LLM").map(p=>n.jsxs("option",{value:p.name,children:[p.name," · ",p.provider," · ",p.ctx]},p.name))}),n.jsx("button",{className:"btn icon","aria-label":"模型参数",onClick:()=>f(!0),children:n.jsx(Fa,{size:15})})]}),s?n.jsx("div",{className:"faint",style:{marginTop:6},children:"Agent 需要支持工具调用（Function Calling）的模型。"}):null,n.jsxs(Un,{open:d,title:"模型参数",onClose:()=>f(!1),footer:n.jsx("button",{className:"btn primary",onClick:()=>f(!1),children:"确定"}),children:[n.jsx(ae,{label:"温度",hint:"越低越稳定",children:n.jsx(rt,{value:i,min:0,max:1,step:.1,onChange:a})}),n.jsx(ae,{label:"回复上限",hint:"tokens",children:n.jsx(rt,{value:o,min:256,max:8e3,step:256,onChange:c})}),n.jsx(ae,{label:"思考模式",children:n.jsxs("select",{className:"select",children:[n.jsx("option",{children:"自动"}),n.jsx("option",{children:"关闭"}),n.jsx("option",{children:"开启（更慢、更准）"})]})})]})]})}function rf({value:e,rows:s=8,vars:i=[]}){const a=Je();return n.jsxs("div",{style:{border:"1px solid var(--border-strong)",borderRadius:8,overflow:"hidden"},children:[n.jsx("textarea",{className:"textarea",style:{border:0,borderRadius:0,boxShadow:"none",minHeight:s*22},defaultValue:e}),n.jsxs("div",{className:"row",style:{padding:"6px 8px",background:"var(--bg-soft)",borderTop:"1px solid var(--border)"},children:[i.map(o=>n.jsx("button",{className:"tag",style:{cursor:"pointer"},title:"插入变量",children:`{{${o}}}`},o)),n.jsx("span",{className:"grow"}),n.jsxs("button",{className:"btn sm ghost",style:{color:"var(--purple)"},onClick:()=>a("AI 已优化提示词结构：角色 / 任务 / 约束 / 输出格式"),children:[n.jsx(Ha,{size:13}),"AI 优化"]})]})]})}function _x({initial:e,agentMode:s}){const[i,a]=k.useState(e),[o,c]=k.useState(!1),[d,f]=k.useState(!1),[p,y]=k.useState("hybrid"),[g,m]=k.useState(3e3),[x,j]=k.useState(.4);return n.jsxs(n.Fragment,{children:[n.jsxs("div",{className:"col",style:{gap:6},children:[i.map(w=>{const E=Ws(w);return n.jsxs("div",{className:"row",style:{border:"1px solid var(--border)",borderRadius:8,padding:"8px 10px"},children:[n.jsx("span",{className:"avatar-tile sm",style:{background:E.color},children:n.jsx(nl,{size:14})}),n.jsxs("span",{className:"grow",children:[E.name,n.jsxs("span",{className:"faint",children:[" · ",E.chunks.toLocaleString()," 块"]})]}),n.jsx("button",{className:"btn ghost sm icon","aria-label":"移除",onClick:()=>a(i.filter(C=>C!==w)),children:n.jsx(Yn,{size:14})})]},w)}),n.jsxs("div",{className:"row",children:[n.jsxs("button",{className:"btn sm",onClick:()=>c(!0),children:[n.jsx(ot,{size:13}),"关联知识库"]}),n.jsxs("button",{className:"btn sm ghost",onClick:()=>f(!0),children:[n.jsx(Fa,{size:13}),"检索参数"]}),n.jsx("span",{className:"grow"}),n.jsxs("span",{className:"faint",children:[p==="hybrid"?"混合检索":p==="semantic"?"语义检索":"全文检索"," · Rerank · ",g," tokens"]})]}),s?n.jsx("div",{className:"faint",children:"作为「知识库搜索」工具提供给 Agent，由模型决定何时检索、用什么关键词检索。"}):null]}),n.jsxs(Un,{open:o,title:"关联知识库",onClose:()=>c(!1),footer:n.jsx("button",{className:"btn primary",onClick:()=>c(!1),children:"完成"}),children:[n.jsx("p",{className:"faint",style:{marginBottom:10},children:"只能选择索引模型相同的知识库（当前：bge-m3）。"}),n.jsx("div",{className:"col",children:Oa.map(w=>{const E=i.includes(w.id),C=w.embedding!=="bge-m3";return n.jsxs("button",{disabled:C,className:`method-card ${E?"active":""}`,style:{opacity:C?.45:1,alignItems:"center"},onClick:()=>a(E?i.filter(b=>b!==w.id):[...i,w.id]),children:[n.jsx("span",{className:"avatar-tile sm",style:{background:w.color},children:n.jsx(nl,{size:14})}),n.jsxs("div",{className:"grow",children:[n.jsx("h4",{children:w.name}),n.jsxs("p",{children:[w.desc,C?` · 索引模型 ${w.embedding} 不一致`:""]})]}),E?n.jsx(le,{tone:"blue",children:"已选"}):null]},w.id)})})]}),n.jsxs(Un,{open:d,title:"检索参数",onClose:()=>f(!1),footer:n.jsx("button",{className:"btn primary",onClick:()=>f(!1),children:"确定"}),children:[n.jsx(ae,{label:n.jsxs(n.Fragment,{children:["检索模式",n.jsx(De,{s:"partial",note:"仅语义"})]}),children:n.jsx("div",{className:"seg",children:[["semantic","语义检索"],["fulltext","全文检索"],["hybrid","混合检索"]].map(([w,E])=>n.jsx("button",{className:p===w?"active":"",onClick:()=>y(w),children:E},w))})}),n.jsx(ae,{label:"引用上限",hint:"tokens",children:n.jsx(rt,{value:g,min:500,max:12e3,step:500,onChange:m})}),n.jsx(ae,{label:"最低相关度",children:n.jsx(rt,{value:x,min:0,max:1,step:.05,onChange:j})}),n.jsxs("div",{className:"row form-item",children:[n.jsx("span",{className:"grow",children:"结果重排"}),n.jsx(Pe,{on:!0,onChange:()=>{},label:"重排"})]}),n.jsxs("div",{className:"row form-item",children:[n.jsxs("span",{className:"grow",children:["问题优化",n.jsx("div",{className:"faint",children:"结合对话历史补全「它」「这个」等指代"})]}),n.jsx(Pe,{on:!0,onChange:()=>{},label:"问题优化"})]}),n.jsxs("div",{className:"row",children:[n.jsxs("span",{className:"grow",children:["无引用时",n.jsx("div",{className:"faint",children:"检索不到依据时的处理方式"})]}),n.jsxs("select",{className:"select sm",style:{width:160},children:[n.jsx("option",{children:"回复「暂无相关信息」"}),n.jsx("option",{children:"允许模型自由回答"}),n.jsx("option",{children:"转人工"})]})]})]})]})}function qs({items:e,placeholder:s}){const[i,a]=k.useState(e),[o,c]=k.useState("");return n.jsxs("div",{className:"col",style:{gap:6},children:[i.map(d=>n.jsxs("div",{className:"row",style:{border:"1px solid var(--border)",borderRadius:8,padding:"6px 10px"},children:[n.jsx("span",{className:"grow",children:d}),n.jsx("button",{className:"btn ghost sm icon","aria-label":"删除",onClick:()=>a(i.filter(f=>f!==d)),children:n.jsx(Yn,{size:13})})]},d)),n.jsxs("div",{className:"row",children:[n.jsx("input",{className:"input sm",value:o,placeholder:s,onChange:d=>c(d.target.value)}),n.jsx("button",{className:"btn sm",onClick:()=>{o&&(a([...i,o]),c(""))},children:"添加"})]})]})}const ow=`# 角色
你是「知枢储能」的售后客服，语气专业、耐心，称呼客户为「您」。

# 工作方式
1. 产品使用、故障、政策类问题：先调用「知识库搜索」，只依据检索结果回答，并标注引用。
2. 用户提供订单号或询问物流：调用「订单查询」。
3. 故障无法远程解决且用户同意上门：调用「创建售后工单」，并告知工单号与预计响应时间。
4. 涉及赔偿、投诉、竞品比价，或同一问题连续 2 次未解决：调用「转人工」。

# 约束
- 不承诺保修政策以外的内容，不报具体项目价格。
- 先给结论，再给步骤；步骤不超过 5 条。`;function aw({app:e}){const s=Je(),[i,a]=k.useState(e.id==="app-service"?["t-order","t-ticket","t-crm"]:["t-search"]),[o,c]=k.useState(!1),[d,f]=k.useState(8),[p,y]=k.useState("tool");return n.jsxs("div",{style:{flex:1,display:"flex",minHeight:0},children:[n.jsxs("div",{style:{width:560,flex:"none",overflow:"auto",padding:"4px 24px 24px",borderRight:"1px solid var(--border)"},children:[n.jsxs(Qt,{icon:n.jsx(yl,{size:16}),title:"模型与角色",children:[n.jsx("div",{className:"field-label",children:"模型"}),n.jsx(Ex,{value:e.model,toolCalling:!0}),n.jsxs("div",{className:"field-label",style:{marginTop:14},children:["角色与工作方式",n.jsx("span",{className:"hint",children:"说清楚何时用哪个工具"})]}),n.jsx(rf,{rows:12,vars:["customer_level","当前时间"],value:e.id==="app-service"?ow:`# 角色
你是销售陪练，扮演一位对价格敏感的工厂采购负责人……`})]}),n.jsx(Qt,{icon:n.jsx(jl,{size:16}),title:n.jsxs(n.Fragment,{children:["工具",n.jsx(De,{s:"todo",note:"tool calling 循环"})]}),extra:n.jsxs("button",{className:"btn sm",onClick:()=>c(!0),children:[n.jsx(ot,{size:13}),"添加"]}),children:n.jsxs("div",{className:"col",style:{gap:8},children:[i.map(g=>{const m=ya.find(x=>x.id===g)||{color:"#3370ff",icon:"Sparkles",name:String(g),kind:""};return n.jsxs("div",{className:"row",style:{border:"1px solid var(--border)",borderRadius:10,padding:"10px 12px"},children:[n.jsx("span",{className:"avatar-tile sm",style:{background:m.color},children:n.jsx(Kt,{name:m.icon,size:14})}),n.jsxs("div",{className:"grow",children:[n.jsxs("div",{className:"row",style:{gap:6},children:[n.jsx("strong",{style:{fontSize:13},children:m.name}),n.jsx(le,{children:m.kind})]}),n.jsx("div",{className:"faint",children:m.desc})]}),n.jsx("button",{className:"btn ghost sm icon","aria-label":"配置",children:n.jsx(Fa,{size:14})}),n.jsx("button",{className:"btn ghost sm icon","aria-label":"移除",onClick:()=>a(i.filter(x=>x!==g)),children:n.jsx(Yn,{size:14})})]},g)}),n.jsxs("div",{className:"row",style:{border:"1px dashed var(--border-strong)",borderRadius:10,padding:"10px 12px",background:"var(--orange-50)"},children:[n.jsx("span",{className:"avatar-tile sm",style:{background:"#f79009"},children:n.jsx(vl,{size:14})}),n.jsxs("div",{className:"grow",children:[n.jsx("strong",{style:{fontSize:13},children:"转人工"}),n.jsx(le,{tone:"orange",children:"内置"}),n.jsx("div",{className:"faint",children:"把会话与摘要推送给人工坐席（企业微信客服 / 工单系统）"})]}),n.jsx(Pe,{on:!0,onChange:()=>{},label:"转人工"})]})]})}),n.jsx(Qt,{icon:n.jsx(Aa,{size:16}),title:"知识库",extra:n.jsxs(le,{children:[e.knowledge.length," 个"]}),children:n.jsx(_x,{initial:e.knowledge,agentMode:!0})}),n.jsxs(Qt,{icon:n.jsx(K0,{size:16}),title:"执行与记忆",children:[n.jsx(ae,{label:"最大推理步数",hint:"单轮最多调用工具次数",children:n.jsx(rt,{value:d,min:1,max:20,onChange:f})}),n.jsxs("div",{className:"col",style:{gap:10},children:[n.jsxs("div",{className:"row",children:[n.jsxs("span",{className:"grow",children:["多轮上下文",n.jsx("div",{className:"faint",children:"携带最近 10 轮对话"})]}),n.jsx(Pe,{on:!0,onChange:()=>{},label:"多轮"})]}),n.jsxs("div",{className:"row",children:[n.jsxs("span",{className:"grow",children:["用户长期记忆",n.jsx(De,{s:"todo"}),n.jsx("div",{className:"faint",children:"记住客户设备型号、历史工单等偏好，跨会话生效"})]}),n.jsx(Pe,{on:!1,onChange:()=>{},label:"长期记忆"})]}),n.jsxs("div",{className:"row",children:[n.jsxs("span",{className:"grow",children:["工具调用前需用户确认",n.jsx("div",{className:"faint",children:"如「创建工单」等有副作用的操作"})]}),n.jsx(Pe,{on:!0,onChange:()=>{},label:"确认"})]})]})]}),n.jsxs(Qt,{icon:n.jsx(ix,{size:16}),title:"对话体验",defaultOpen:!1,children:[n.jsx("div",{className:"field-label",children:"开场白"}),n.jsx("textarea",{className:"textarea",style:{minHeight:60},defaultValue:e.opening??""}),n.jsx("div",{className:"field-label",style:{marginTop:12},children:"猜你想问"}),n.jsx(qs,{items:e.suggestions??[],placeholder:"添加推荐问题"}),n.jsxs("div",{className:"row",style:{marginTop:12},children:[n.jsx("span",{className:"grow",children:"展示思考与工具调用过程"}),n.jsx(Pe,{on:!0,onChange:()=>{},label:"展示过程"})]})]}),n.jsxs(Qt,{icon:n.jsx(fx,{size:16}),title:"安全护栏",defaultOpen:!1,children:[n.jsx("div",{className:"field-label",children:"禁止承诺 / 禁止话题"}),n.jsx(qs,{items:["超出保修政策的承诺","具体项目报价","竞品负面评价"],placeholder:"添加"}),n.jsxs("div",{className:"row",style:{marginTop:12},children:[n.jsxs("span",{className:"grow",children:["敏感词过滤",n.jsx("div",{className:"faint",children:"使用「客服通用」词库"})]}),n.jsx(Pe,{on:!0,onChange:()=>{},label:"敏感词"})]})]})]}),n.jsx("div",{className:"grow",style:{display:"flex",flexDirection:"column",minWidth:0,background:"var(--bg-soft)"},children:n.jsx(nf,{app:e,debug:!0,title:n.jsxs(n.Fragment,{children:[n.jsx("strong",{children:"调试预览"}),n.jsx(le,{tone:"orange",children:"草稿"}),n.jsx("span",{className:"faint",children:"展开每轮的规划与工具调用"})]})})}),n.jsxs(Un,{open:o,title:"添加工具",onClose:()=>c(!1),wide:!0,footer:n.jsx("button",{className:"btn primary",onClick:()=>c(!1),children:"完成"}),children:[n.jsxs("div",{className:"seg",style:{marginBottom:14},children:[n.jsx("button",{className:p==="tool"?"active":"",onClick:()=>y("tool"),children:"工具库"}),n.jsx("button",{className:p==="flow"?"active":"",onClick:()=>y("flow"),children:"工作流作为工具"}),n.jsx("button",{className:p==="mcp"?"active":"",onClick:()=>y("mcp"),children:"MCP 服务"})]}),p==="tool"?n.jsx("div",{className:"grid c2",style:{gap:10},children:ya.map(g=>{const m=i.includes(g.id);return n.jsxs("button",{className:`method-card ${m?"active":""}`,onClick:()=>{a(m?i.filter(x=>x!==g.id):[...i,g.id])},children:[n.jsx("span",{className:"avatar-tile sm",style:{background:g.color},children:n.jsx(Kt,{name:g.icon,size:14})}),n.jsxs("div",{className:"grow",children:[n.jsxs("h4",{children:[g.name,n.jsx(le,{children:g.kind}),g.status==="beta"?n.jsx(le,{tone:"orange",children:"Beta"}):null]}),n.jsx("p",{children:g.desc})]}),m?n.jsx(le,{tone:"blue",children:"已添加"}):null]},g.id)})}):null,p==="flow"?n.jsxs("div",{className:"col",children:[n.jsx("p",{className:"faint",children:"已发布的 Chat Flow 可以作为工具被 Agent 调用，适合把固定流程封装成能力。"}),an.filter(g=>g.type==="chatflow").map(g=>n.jsxs("button",{className:"method-card",onClick:()=>s(`已添加「${g.name}」为工具`),children:[n.jsx(Kt,{name:g.icon}),n.jsxs("div",{className:"grow",children:[n.jsx("h4",{children:g.name}),n.jsx("p",{children:g.desc})]})]},g.id))]}):null,p==="mcp"?n.jsxs("div",{className:"col",children:[n.jsx(ae,{label:"MCP 服务地址",children:n.jsx("input",{className:"input",placeholder:"https://mcp.example.com/sse"})}),n.jsx(ae,{label:"鉴权 Header",children:n.jsx("input",{className:"input",placeholder:"Authorization: Bearer ..."})}),n.jsx("button",{className:"btn",style:{alignSelf:"flex-start"},onClick:()=>s("已发现 6 个工具：查询库存、查询价格…"),children:"连接并发现工具"})]}):null]})]})}function et(e){if(typeof e=="string"||typeof e=="number")return""+e;let s="";if(Array.isArray(e))for(let i=0,a;i<e.length;i++)(a=et(e[i]))!==""&&(s+=(s&&" ")+a);else for(let i in e)e[i]&&(s+=(s&&" ")+i);return s}var cw={value:()=>{}};function Ba(){for(var e=0,s=arguments.length,i={},a;e<s;++e){if(!(a=arguments[e]+"")||a in i||/[\s.]/.test(a))throw new Error("illegal type: "+a);i[a]=[]}return new oa(i)}function oa(e){this._=e}function uw(e,s){return e.trim().split(/^|\s+/).map(function(i){var a="",o=i.indexOf(".");if(o>=0&&(a=i.slice(o+1),i=i.slice(0,o)),i&&!s.hasOwnProperty(i))throw new Error("unknown type: "+i);return{type:i,name:a}})}oa.prototype=Ba.prototype={constructor:oa,on:function(e,s){var i=this._,a=uw(e+"",i),o,c=-1,d=a.length;if(arguments.length<2){for(;++c<d;)if((o=(e=a[c]).type)&&(o=dw(i[o],e.name)))return o;return}if(s!=null&&typeof s!="function")throw new Error("invalid callback: "+s);for(;++c<d;)if(o=(e=a[c]).type)i[o]=um(i[o],e.name,s);else if(s==null)for(o in i)i[o]=um(i[o],e.name,null);return this},copy:function(){var e={},s=this._;for(var i in s)e[i]=s[i].slice();return new oa(e)},call:function(e,s){if((o=arguments.length-2)>0)for(var i=new Array(o),a=0,o,c;a<o;++a)i[a]=arguments[a+2];if(!this._.hasOwnProperty(e))throw new Error("unknown type: "+e);for(c=this._[e],a=0,o=c.length;a<o;++a)c[a].value.apply(s,i)},apply:function(e,s,i){if(!this._.hasOwnProperty(e))throw new Error("unknown type: "+e);for(var a=this._[e],o=0,c=a.length;o<c;++o)a[o].value.apply(s,i)}};function dw(e,s){for(var i=0,a=e.length,o;i<a;++i)if((o=e[i]).name===s)return o.value}function um(e,s,i){for(var a=0,o=e.length;a<o;++a)if(e[a].name===s){e[a]=cw,e=e.slice(0,a).concat(e.slice(a+1));break}return i!=null&&e.push({name:s,value:i}),e}var kd="http://www.w3.org/1999/xhtml";const dm={svg:"http://www.w3.org/2000/svg",xhtml:kd,xlink:"http://www.w3.org/1999/xlink",xml:"http://www.w3.org/XML/1998/namespace",xmlns:"http://www.w3.org/2000/xmlns/"};function Va(e){var s=e+="",i=s.indexOf(":");return i>=0&&(s=e.slice(0,i))!=="xmlns"&&(e=e.slice(i+1)),dm.hasOwnProperty(s)?{space:dm[s],local:e}:e}function fw(e){return function(){var s=this.ownerDocument,i=this.namespaceURI;return i===kd&&s.documentElement.namespaceURI===kd?s.createElement(e):s.createElementNS(i,e)}}function hw(e){return function(){return this.ownerDocument.createElementNS(e.space,e.local)}}function Mx(e){var s=Va(e);return(s.local?hw:fw)(s)}function pw(){}function sf(e){return e==null?pw:function(){return this.querySelector(e)}}function mw(e){typeof e!="function"&&(e=sf(e));for(var s=this._groups,i=s.length,a=new Array(i),o=0;o<i;++o)for(var c=s[o],d=c.length,f=a[o]=new Array(d),p,y,g=0;g<d;++g)(p=c[g])&&(y=e.call(p,p.__data__,g,c))&&("__data__"in p&&(y.__data__=p.__data__),f[g]=y);return new Ft(a,this._parents)}function xw(e){return e==null?[]:Array.isArray(e)?e:Array.from(e)}function gw(){return[]}function zx(e){return e==null?gw:function(){return this.querySelectorAll(e)}}function yw(e){return function(){return xw(e.apply(this,arguments))}}function vw(e){typeof e=="function"?e=yw(e):e=zx(e);for(var s=this._groups,i=s.length,a=[],o=[],c=0;c<i;++c)for(var d=s[c],f=d.length,p,y=0;y<f;++y)(p=d[y])&&(a.push(e.call(p,p.__data__,y,d)),o.push(p));return new Ft(a,o)}function Px(e){return function(){return this.matches(e)}}function Rx(e){return function(s){return s.matches(e)}}var jw=Array.prototype.find;function ww(e){return function(){return jw.call(this.children,e)}}function kw(){return this.firstElementChild}function Nw(e){return this.select(e==null?kw:ww(typeof e=="function"?e:Rx(e)))}var Sw=Array.prototype.filter;function bw(){return Array.from(this.children)}function Cw(e){return function(){return Sw.call(this.children,e)}}function Ew(e){return this.selectAll(e==null?bw:Cw(typeof e=="function"?e:Rx(e)))}function _w(e){typeof e!="function"&&(e=Px(e));for(var s=this._groups,i=s.length,a=new Array(i),o=0;o<i;++o)for(var c=s[o],d=c.length,f=a[o]=[],p,y=0;y<d;++y)(p=c[y])&&e.call(p,p.__data__,y,c)&&f.push(p);return new Ft(a,this._parents)}function Tx(e){return new Array(e.length)}function Mw(){return new Ft(this._enter||this._groups.map(Tx),this._parents)}function va(e,s){this.ownerDocument=e.ownerDocument,this.namespaceURI=e.namespaceURI,this._next=null,this._parent=e,this.__data__=s}va.prototype={constructor:va,appendChild:function(e){return this._parent.insertBefore(e,this._next)},insertBefore:function(e,s){return this._parent.insertBefore(e,s)},querySelector:function(e){return this._parent.querySelector(e)},querySelectorAll:function(e){return this._parent.querySelectorAll(e)}};function zw(e){return function(){return e}}function Pw(e,s,i,a,o,c){for(var d=0,f,p=s.length,y=c.length;d<y;++d)(f=s[d])?(f.__data__=c[d],a[d]=f):i[d]=new va(e,c[d]);for(;d<p;++d)(f=s[d])&&(o[d]=f)}function Rw(e,s,i,a,o,c,d){var f,p,y=new Map,g=s.length,m=c.length,x=new Array(g),j;for(f=0;f<g;++f)(p=s[f])&&(x[f]=j=d.call(p,p.__data__,f,s)+"",y.has(j)?o[f]=p:y.set(j,p));for(f=0;f<m;++f)j=d.call(e,c[f],f,c)+"",(p=y.get(j))?(a[f]=p,p.__data__=c[f],y.delete(j)):i[f]=new va(e,c[f]);for(f=0;f<g;++f)(p=s[f])&&y.get(x[f])===p&&(o[f]=p)}function Tw(e){return e.__data__}function Lw(e,s){if(!arguments.length)return Array.from(this,Tw);var i=s?Rw:Pw,a=this._parents,o=this._groups;typeof e!="function"&&(e=zw(e));for(var c=o.length,d=new Array(c),f=new Array(c),p=new Array(c),y=0;y<c;++y){var g=a[y],m=o[y],x=m.length,j=Aw(e.call(g,g&&g.__data__,y,a)),w=j.length,E=f[y]=new Array(w),C=d[y]=new Array(w),b=p[y]=new Array(x);i(g,m,E,C,b,j,s);for(var M=0,S=0,z,A;M<w;++M)if(z=E[M]){for(M>=S&&(S=M+1);!(A=C[S])&&++S<w;);z._next=A||null}}return d=new Ft(d,a),d._enter=f,d._exit=p,d}function Aw(e){return typeof e=="object"&&"length"in e?e:Array.from(e)}function Iw(){return new Ft(this._exit||this._groups.map(Tx),this._parents)}function $w(e,s,i){var a=this.enter(),o=this,c=this.exit();return typeof e=="function"?(a=e(a),a&&(a=a.selection())):a=a.append(e+""),s!=null&&(o=s(o),o&&(o=o.selection())),i==null?c.remove():i(c),a&&o?a.merge(o).order():o}function Dw(e){for(var s=e.selection?e.selection():e,i=this._groups,a=s._groups,o=i.length,c=a.length,d=Math.min(o,c),f=new Array(o),p=0;p<d;++p)for(var y=i[p],g=a[p],m=y.length,x=f[p]=new Array(m),j,w=0;w<m;++w)(j=y[w]||g[w])&&(x[w]=j);for(;p<o;++p)f[p]=i[p];return new Ft(f,this._parents)}function Fw(){for(var e=this._groups,s=-1,i=e.length;++s<i;)for(var a=e[s],o=a.length-1,c=a[o],d;--o>=0;)(d=a[o])&&(c&&d.compareDocumentPosition(c)^4&&c.parentNode.insertBefore(d,c),c=d);return this}function Hw(e){e||(e=Ow);function s(m,x){return m&&x?e(m.__data__,x.__data__):!m-!x}for(var i=this._groups,a=i.length,o=new Array(a),c=0;c<a;++c){for(var d=i[c],f=d.length,p=o[c]=new Array(f),y,g=0;g<f;++g)(y=d[g])&&(p[g]=y);p.sort(s)}return new Ft(o,this._parents).order()}function Ow(e,s){return e<s?-1:e>s?1:e>=s?0:NaN}function Bw(){var e=arguments[0];return arguments[0]=this,e.apply(null,arguments),this}function Vw(){return Array.from(this)}function Ww(){for(var e=this._groups,s=0,i=e.length;s<i;++s)for(var a=e[s],o=0,c=a.length;o<c;++o){var d=a[o];if(d)return d}return null}function qw(){let e=0;for(const s of this)++e;return e}function Uw(){return!this.node()}function Xw(e){for(var s=this._groups,i=0,a=s.length;i<a;++i)for(var o=s[i],c=0,d=o.length,f;c<d;++c)(f=o[c])&&e.call(f,f.__data__,c,o);return this}function Yw(e){return function(){this.removeAttribute(e)}}function Qw(e){return function(){this.removeAttributeNS(e.space,e.local)}}function Kw(e,s){return function(){this.setAttribute(e,s)}}function Gw(e,s){return function(){this.setAttributeNS(e.space,e.local,s)}}function Zw(e,s){return function(){var i=s.apply(this,arguments);i==null?this.removeAttribute(e):this.setAttribute(e,i)}}function Jw(e,s){return function(){var i=s.apply(this,arguments);i==null?this.removeAttributeNS(e.space,e.local):this.setAttributeNS(e.space,e.local,i)}}function ek(e,s){var i=Va(e);if(arguments.length<2){var a=this.node();return i.local?a.getAttributeNS(i.space,i.local):a.getAttribute(i)}return this.each((s==null?i.local?Qw:Yw:typeof s=="function"?i.local?Jw:Zw:i.local?Gw:Kw)(i,s))}function Lx(e){return e.ownerDocument&&e.ownerDocument.defaultView||e.document&&e||e.defaultView}function tk(e){return function(){this.style.removeProperty(e)}}function nk(e,s,i){return function(){this.style.setProperty(e,s,i)}}function rk(e,s,i){return function(){var a=s.apply(this,arguments);a==null?this.style.removeProperty(e):this.style.setProperty(e,a,i)}}function sk(e,s,i){return arguments.length>1?this.each((s==null?tk:typeof s=="function"?rk:nk)(e,s,i??"")):Us(this.node(),e)}function Us(e,s){return e.style.getPropertyValue(s)||Lx(e).getComputedStyle(e,null).getPropertyValue(s)}function ik(e){return function(){delete this[e]}}function lk(e,s){return function(){this[e]=s}}function ok(e,s){return function(){var i=s.apply(this,arguments);i==null?delete this[e]:this[e]=i}}function ak(e,s){return arguments.length>1?this.each((s==null?ik:typeof s=="function"?ok:lk)(e,s)):this.node()[e]}function Ax(e){return e.trim().split(/^|\s+/)}function lf(e){return e.classList||new Ix(e)}function Ix(e){this._node=e,this._names=Ax(e.getAttribute("class")||"")}Ix.prototype={add:function(e){var s=this._names.indexOf(e);s<0&&(this._names.push(e),this._node.setAttribute("class",this._names.join(" ")))},remove:function(e){var s=this._names.indexOf(e);s>=0&&(this._names.splice(s,1),this._node.setAttribute("class",this._names.join(" ")))},contains:function(e){return this._names.indexOf(e)>=0}};function $x(e,s){for(var i=lf(e),a=-1,o=s.length;++a<o;)i.add(s[a])}function Dx(e,s){for(var i=lf(e),a=-1,o=s.length;++a<o;)i.remove(s[a])}function ck(e){return function(){$x(this,e)}}function uk(e){return function(){Dx(this,e)}}function dk(e,s){return function(){(s.apply(this,arguments)?$x:Dx)(this,e)}}function fk(e,s){var i=Ax(e+"");if(arguments.length<2){for(var a=lf(this.node()),o=-1,c=i.length;++o<c;)if(!a.contains(i[o]))return!1;return!0}return this.each((typeof s=="function"?dk:s?ck:uk)(i,s))}function hk(){this.textContent=""}function pk(e){return function(){this.textContent=e}}function mk(e){return function(){var s=e.apply(this,arguments);this.textContent=s??""}}function xk(e){return arguments.length?this.each(e==null?hk:(typeof e=="function"?mk:pk)(e)):this.node().textContent}function gk(){this.innerHTML=""}function yk(e){return function(){this.innerHTML=e}}function vk(e){return function(){var s=e.apply(this,arguments);this.innerHTML=s??""}}function jk(e){return arguments.length?this.each(e==null?gk:(typeof e=="function"?vk:yk)(e)):this.node().innerHTML}function wk(){this.nextSibling&&this.parentNode.appendChild(this)}function kk(){return this.each(wk)}function Nk(){this.previousSibling&&this.parentNode.insertBefore(this,this.parentNode.firstChild)}function Sk(){return this.each(Nk)}function bk(e){var s=typeof e=="function"?e:Mx(e);return this.select(function(){return this.appendChild(s.apply(this,arguments))})}function Ck(){return null}function Ek(e,s){var i=typeof e=="function"?e:Mx(e),a=s==null?Ck:typeof s=="function"?s:sf(s);return this.select(function(){return this.insertBefore(i.apply(this,arguments),a.apply(this,arguments)||null)})}function _k(){var e=this.parentNode;e&&e.removeChild(this)}function Mk(){return this.each(_k)}function zk(){var e=this.cloneNode(!1),s=this.parentNode;return s?s.insertBefore(e,this.nextSibling):e}function Pk(){var e=this.cloneNode(!0),s=this.parentNode;return s?s.insertBefore(e,this.nextSibling):e}function Rk(e){return this.select(e?Pk:zk)}function Tk(e){return arguments.length?this.property("__data__",e):this.node().__data__}function Lk(e){return function(s){e.call(this,s,this.__data__)}}function Ak(e){return e.trim().split(/^|\s+/).map(function(s){var i="",a=s.indexOf(".");return a>=0&&(i=s.slice(a+1),s=s.slice(0,a)),{type:s,name:i}})}function Ik(e){return function(){var s=this.__on;if(s){for(var i=0,a=-1,o=s.length,c;i<o;++i)c=s[i],(!e.type||c.type===e.type)&&c.name===e.name?this.removeEventListener(c.type,c.listener,c.options):s[++a]=c;++a?s.length=a:delete this.__on}}}function $k(e,s,i){return function(){var a=this.__on,o,c=Lk(s);if(a){for(var d=0,f=a.length;d<f;++d)if((o=a[d]).type===e.type&&o.name===e.name){this.removeEventListener(o.type,o.listener,o.options),this.addEventListener(o.type,o.listener=c,o.options=i),o.value=s;return}}this.addEventListener(e.type,c,i),o={type:e.type,name:e.name,value:s,listener:c,options:i},a?a.push(o):this.__on=[o]}}function Dk(e,s,i){var a=Ak(e+""),o,c=a.length,d;if(arguments.length<2){var f=this.node().__on;if(f){for(var p=0,y=f.length,g;p<y;++p)for(o=0,g=f[p];o<c;++o)if((d=a[o]).type===g.type&&d.name===g.name)return g.value}return}for(f=s?$k:Ik,o=0;o<c;++o)this.each(f(a[o],s,i));return this}function Fx(e,s,i){var a=Lx(e),o=a.CustomEvent;typeof o=="function"?o=new o(s,i):(o=a.document.createEvent("Event"),i?(o.initEvent(s,i.bubbles,i.cancelable),o.detail=i.detail):o.initEvent(s,!1,!1)),e.dispatchEvent(o)}function Fk(e,s){return function(){return Fx(this,e,s)}}function Hk(e,s){return function(){return Fx(this,e,s.apply(this,arguments))}}function Ok(e,s){return this.each((typeof s=="function"?Hk:Fk)(e,s))}function*Bk(){for(var e=this._groups,s=0,i=e.length;s<i;++s)for(var a=e[s],o=0,c=a.length,d;o<c;++o)(d=a[o])&&(yield d)}var Hx=[null];function Ft(e,s){this._groups=e,this._parents=s}function wl(){return new Ft([[document.documentElement]],Hx)}function Vk(){return this}Ft.prototype=wl.prototype={constructor:Ft,select:mw,selectAll:vw,selectChild:Nw,selectChildren:Ew,filter:_w,data:Lw,enter:Mw,exit:Iw,join:$w,merge:Dw,selection:Vk,order:Fw,sort:Hw,call:Bw,nodes:Vw,node:Ww,size:qw,empty:Uw,each:Xw,attr:ek,style:sk,property:ak,classed:fk,text:xk,html:jk,raise:kk,lower:Sk,append:bk,insert:Ek,remove:Mk,clone:Rk,datum:Tk,on:Dk,dispatch:Ok,[Symbol.iterator]:Bk};function $t(e){return typeof e=="string"?new Ft([[document.querySelector(e)]],[document.documentElement]):new Ft([[e]],Hx)}function Wk(e){let s;for(;s=e.sourceEvent;)e=s;return e}function ln(e,s){if(e=Wk(e),s===void 0&&(s=e.currentTarget),s){var i=s.ownerSVGElement||s;if(i.createSVGPoint){var a=i.createSVGPoint();return a.x=e.clientX,a.y=e.clientY,a=a.matrixTransform(s.getScreenCTM().inverse()),[a.x,a.y]}if(s.getBoundingClientRect){var o=s.getBoundingClientRect();return[e.clientX-o.left-s.clientLeft,e.clientY-o.top-s.clientTop]}}return[e.pageX,e.pageY]}const qk={passive:!1},sl={capture:!0,passive:!1};function td(e){e.stopImmediatePropagation()}function Is(e){e.preventDefault(),e.stopImmediatePropagation()}function Ox(e){var s=e.document.documentElement,i=$t(e).on("dragstart.drag",Is,sl);"onselectstart"in s?i.on("selectstart.drag",Is,sl):(s.__noselect=s.style.MozUserSelect,s.style.MozUserSelect="none")}function Bx(e,s){var i=e.document.documentElement,a=$t(e).on("dragstart.drag",null);s&&(a.on("click.drag",Is,sl),setTimeout(function(){a.on("click.drag",null)},0)),"onselectstart"in i?a.on("selectstart.drag",null):(i.style.MozUserSelect=i.__noselect,delete i.__noselect)}const Yo=e=>()=>e;function Nd(e,{sourceEvent:s,subject:i,target:a,identifier:o,active:c,x:d,y:f,dx:p,dy:y,dispatch:g}){Object.defineProperties(this,{type:{value:e,enumerable:!0,configurable:!0},sourceEvent:{value:s,enumerable:!0,configurable:!0},subject:{value:i,enumerable:!0,configurable:!0},target:{value:a,enumerable:!0,configurable:!0},identifier:{value:o,enumerable:!0,configurable:!0},active:{value:c,enumerable:!0,configurable:!0},x:{value:d,enumerable:!0,configurable:!0},y:{value:f,enumerable:!0,configurable:!0},dx:{value:p,enumerable:!0,configurable:!0},dy:{value:y,enumerable:!0,configurable:!0},_:{value:g}})}Nd.prototype.on=function(){var e=this._.on.apply(this._,arguments);return e===this._?this:e};function Uk(e){return!e.ctrlKey&&!e.button}function Xk(){return this.parentNode}function Yk(e,s){return s??{x:e.x,y:e.y}}function Qk(){return navigator.maxTouchPoints||"ontouchstart"in this}function Vx(){var e=Uk,s=Xk,i=Yk,a=Qk,o={},c=Ba("start","drag","end"),d=0,f,p,y,g,m=0;function x(z){z.on("mousedown.drag",j).filter(a).on("touchstart.drag",C).on("touchmove.drag",b,qk).on("touchend.drag touchcancel.drag",M).style("touch-action","none").style("-webkit-tap-highlight-color","rgba(0,0,0,0)")}function j(z,A){if(!(g||!e.call(this,z,A))){var I=S(this,s.call(this,z,A),z,A,"mouse");I&&($t(z.view).on("mousemove.drag",w,sl).on("mouseup.drag",E,sl),Ox(z.view),td(z),y=!1,f=z.clientX,p=z.clientY,I("start",z))}}function w(z){if(Is(z),!y){var A=z.clientX-f,I=z.clientY-p;y=A*A+I*I>m}o.mouse("drag",z)}function E(z){$t(z.view).on("mousemove.drag mouseup.drag",null),Bx(z.view,y),Is(z),o.mouse("end",z)}function C(z,A){if(e.call(this,z,A)){var I=z.changedTouches,O=s.call(this,z,A),R=I.length,V,te;for(V=0;V<R;++V)(te=S(this,O,z,A,I[V].identifier,I[V]))&&(td(z),te("start",z,I[V]))}}function b(z){var A=z.changedTouches,I=A.length,O,R;for(O=0;O<I;++O)(R=o[A[O].identifier])&&(Is(z),R("drag",z,A[O]))}function M(z){var A=z.changedTouches,I=A.length,O,R;for(g&&clearTimeout(g),g=setTimeout(function(){g=null},500),O=0;O<I;++O)(R=o[A[O].identifier])&&(td(z),R("end",z,A[O]))}function S(z,A,I,O,R,V){var te=c.copy(),G=ln(V||I,A),ne,Z,P;if((P=i.call(z,new Nd("beforestart",{sourceEvent:I,target:x,identifier:R,active:d,x:G[0],y:G[1],dx:0,dy:0,dispatch:te}),O))!=null)return ne=P.x-G[0]||0,Z=P.y-G[1]||0,function W(q,U,F){var D=G,H;switch(q){case"start":o[R]=W,H=d++;break;case"end":delete o[R],--d;case"drag":G=ln(F||U,A),H=d;break}te.call(q,z,new Nd(q,{sourceEvent:U,subject:P,target:x,identifier:R,active:H,x:G[0]+ne,y:G[1]+Z,dx:G[0]-D[0],dy:G[1]-D[1],dispatch:te}),O)}}return x.filter=function(z){return arguments.length?(e=typeof z=="function"?z:Yo(!!z),x):e},x.container=function(z){return arguments.length?(s=typeof z=="function"?z:Yo(z),x):s},x.subject=function(z){return arguments.length?(i=typeof z=="function"?z:Yo(z),x):i},x.touchable=function(z){return arguments.length?(a=typeof z=="function"?z:Yo(!!z),x):a},x.on=function(){var z=c.on.apply(c,arguments);return z===c?x:z},x.clickDistance=function(z){return arguments.length?(m=(z=+z)*z,x):Math.sqrt(m)},x}function of(e,s,i){e.prototype=s.prototype=i,i.constructor=e}function Wx(e,s){var i=Object.create(e.prototype);for(var a in s)i[a]=s[a];return i}function kl(){}var il=.7,ja=1/il,$s="\\s*([+-]?\\d+)\\s*",ll="\\s*([+-]?(?:\\d*\\.)?\\d+(?:[eE][+-]?\\d+)?)\\s*",Cn="\\s*([+-]?(?:\\d*\\.)?\\d+(?:[eE][+-]?\\d+)?)%\\s*",Kk=/^#([0-9a-f]{3,8})$/,Gk=new RegExp(`^rgb\\(${$s},${$s},${$s}\\)$`),Zk=new RegExp(`^rgb\\(${Cn},${Cn},${Cn}\\)$`),Jk=new RegExp(`^rgba\\(${$s},${$s},${$s},${ll}\\)$`),eN=new RegExp(`^rgba\\(${Cn},${Cn},${Cn},${ll}\\)$`),tN=new RegExp(`^hsl\\(${ll},${Cn},${Cn}\\)$`),nN=new RegExp(`^hsla\\(${ll},${Cn},${Cn},${ll}\\)$`),fm={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074};of(kl,Gr,{copy(e){return Object.assign(new this.constructor,this,e)},displayable(){return this.rgb().displayable()},hex:hm,formatHex:hm,formatHex8:rN,formatHsl:sN,formatRgb:pm,toString:pm});function hm(){return this.rgb().formatHex()}function rN(){return this.rgb().formatHex8()}function sN(){return qx(this).formatHsl()}function pm(){return this.rgb().formatRgb()}function Gr(e){var s,i;return e=(e+"").trim().toLowerCase(),(s=Kk.exec(e))?(i=s[1].length,s=parseInt(s[1],16),i===6?mm(s):i===3?new Mt(s>>8&15|s>>4&240,s>>4&15|s&240,(s&15)<<4|s&15,1):i===8?Qo(s>>24&255,s>>16&255,s>>8&255,(s&255)/255):i===4?Qo(s>>12&15|s>>8&240,s>>8&15|s>>4&240,s>>4&15|s&240,((s&15)<<4|s&15)/255):null):(s=Gk.exec(e))?new Mt(s[1],s[2],s[3],1):(s=Zk.exec(e))?new Mt(s[1]*255/100,s[2]*255/100,s[3]*255/100,1):(s=Jk.exec(e))?Qo(s[1],s[2],s[3],s[4]):(s=eN.exec(e))?Qo(s[1]*255/100,s[2]*255/100,s[3]*255/100,s[4]):(s=tN.exec(e))?ym(s[1],s[2]/100,s[3]/100,1):(s=nN.exec(e))?ym(s[1],s[2]/100,s[3]/100,s[4]):fm.hasOwnProperty(e)?mm(fm[e]):e==="transparent"?new Mt(NaN,NaN,NaN,0):null}function mm(e){return new Mt(e>>16&255,e>>8&255,e&255,1)}function Qo(e,s,i,a){return a<=0&&(e=s=i=NaN),new Mt(e,s,i,a)}function iN(e){return e instanceof kl||(e=Gr(e)),e?(e=e.rgb(),new Mt(e.r,e.g,e.b,e.opacity)):new Mt}function Sd(e,s,i,a){return arguments.length===1?iN(e):new Mt(e,s,i,a??1)}function Mt(e,s,i,a){this.r=+e,this.g=+s,this.b=+i,this.opacity=+a}of(Mt,Sd,Wx(kl,{brighter(e){return e=e==null?ja:Math.pow(ja,e),new Mt(this.r*e,this.g*e,this.b*e,this.opacity)},darker(e){return e=e==null?il:Math.pow(il,e),new Mt(this.r*e,this.g*e,this.b*e,this.opacity)},rgb(){return this},clamp(){return new Mt(qr(this.r),qr(this.g),qr(this.b),wa(this.opacity))},displayable(){return-.5<=this.r&&this.r<255.5&&-.5<=this.g&&this.g<255.5&&-.5<=this.b&&this.b<255.5&&0<=this.opacity&&this.opacity<=1},hex:xm,formatHex:xm,formatHex8:lN,formatRgb:gm,toString:gm}));function xm(){return`#${Br(this.r)}${Br(this.g)}${Br(this.b)}`}function lN(){return`#${Br(this.r)}${Br(this.g)}${Br(this.b)}${Br((isNaN(this.opacity)?1:this.opacity)*255)}`}function gm(){const e=wa(this.opacity);return`${e===1?"rgb(":"rgba("}${qr(this.r)}, ${qr(this.g)}, ${qr(this.b)}${e===1?")":`, ${e})`}`}function wa(e){return isNaN(e)?1:Math.max(0,Math.min(1,e))}function qr(e){return Math.max(0,Math.min(255,Math.round(e)||0))}function Br(e){return e=qr(e),(e<16?"0":"")+e.toString(16)}function ym(e,s,i,a){return a<=0?e=s=i=NaN:i<=0||i>=1?e=s=NaN:s<=0&&(e=NaN),new on(e,s,i,a)}function qx(e){if(e instanceof on)return new on(e.h,e.s,e.l,e.opacity);if(e instanceof kl||(e=Gr(e)),!e)return new on;if(e instanceof on)return e;e=e.rgb();var s=e.r/255,i=e.g/255,a=e.b/255,o=Math.min(s,i,a),c=Math.max(s,i,a),d=NaN,f=c-o,p=(c+o)/2;return f?(s===c?d=(i-a)/f+(i<a)*6:i===c?d=(a-s)/f+2:d=(s-i)/f+4,f/=p<.5?c+o:2-c-o,d*=60):f=p>0&&p<1?0:d,new on(d,f,p,e.opacity)}function oN(e,s,i,a){return arguments.length===1?qx(e):new on(e,s,i,a??1)}function on(e,s,i,a){this.h=+e,this.s=+s,this.l=+i,this.opacity=+a}of(on,oN,Wx(kl,{brighter(e){return e=e==null?ja:Math.pow(ja,e),new on(this.h,this.s,this.l*e,this.opacity)},darker(e){return e=e==null?il:Math.pow(il,e),new on(this.h,this.s,this.l*e,this.opacity)},rgb(){var e=this.h%360+(this.h<0)*360,s=isNaN(e)||isNaN(this.s)?0:this.s,i=this.l,a=i+(i<.5?i:1-i)*s,o=2*i-a;return new Mt(nd(e>=240?e-240:e+120,o,a),nd(e,o,a),nd(e<120?e+240:e-120,o,a),this.opacity)},clamp(){return new on(vm(this.h),Ko(this.s),Ko(this.l),wa(this.opacity))},displayable(){return(0<=this.s&&this.s<=1||isNaN(this.s))&&0<=this.l&&this.l<=1&&0<=this.opacity&&this.opacity<=1},formatHsl(){const e=wa(this.opacity);return`${e===1?"hsl(":"hsla("}${vm(this.h)}, ${Ko(this.s)*100}%, ${Ko(this.l)*100}%${e===1?")":`, ${e})`}`}}));function vm(e){return e=(e||0)%360,e<0?e+360:e}function Ko(e){return Math.max(0,Math.min(1,e||0))}function nd(e,s,i){return(e<60?s+(i-s)*e/60:e<180?i:e<240?s+(i-s)*(240-e)/60:s)*255}const af=e=>()=>e;function aN(e,s){return function(i){return e+i*s}}function cN(e,s,i){return e=Math.pow(e,i),s=Math.pow(s,i)-e,i=1/i,function(a){return Math.pow(e+a*s,i)}}function uN(e){return(e=+e)==1?Ux:function(s,i){return i-s?cN(s,i,e):af(isNaN(s)?i:s)}}function Ux(e,s){var i=s-e;return i?aN(e,i):af(isNaN(e)?s:e)}const ka=(function e(s){var i=uN(s);function a(o,c){var d=i((o=Sd(o)).r,(c=Sd(c)).r),f=i(o.g,c.g),p=i(o.b,c.b),y=Ux(o.opacity,c.opacity);return function(g){return o.r=d(g),o.g=f(g),o.b=p(g),o.opacity=y(g),o+""}}return a.gamma=e,a})(1);function dN(e,s){s||(s=[]);var i=e?Math.min(s.length,e.length):0,a=s.slice(),o;return function(c){for(o=0;o<i;++o)a[o]=e[o]*(1-c)+s[o]*c;return a}}function fN(e){return ArrayBuffer.isView(e)&&!(e instanceof DataView)}function hN(e,s){var i=s?s.length:0,a=e?Math.min(i,e.length):0,o=new Array(a),c=new Array(i),d;for(d=0;d<a;++d)o[d]=el(e[d],s[d]);for(;d<i;++d)c[d]=s[d];return function(f){for(d=0;d<a;++d)c[d]=o[d](f);return c}}function pN(e,s){var i=new Date;return e=+e,s=+s,function(a){return i.setTime(e*(1-a)+s*a),i}}function bn(e,s){return e=+e,s=+s,function(i){return e*(1-i)+s*i}}function mN(e,s){var i={},a={},o;(e===null||typeof e!="object")&&(e={}),(s===null||typeof s!="object")&&(s={});for(o in s)o in e?i[o]=el(e[o],s[o]):a[o]=s[o];return function(c){for(o in i)a[o]=i[o](c);return a}}var bd=/[-+]?(?:\d+\.?\d*|\.?\d+)(?:[eE][-+]?\d+)?/g,rd=new RegExp(bd.source,"g");function xN(e){return function(){return e}}function gN(e){return function(s){return e(s)+""}}function Xx(e,s){var i=bd.lastIndex=rd.lastIndex=0,a,o,c,d=-1,f=[],p=[];for(e=e+"",s=s+"";(a=bd.exec(e))&&(o=rd.exec(s));)(c=o.index)>i&&(c=s.slice(i,c),f[d]?f[d]+=c:f[++d]=c),(a=a[0])===(o=o[0])?f[d]?f[d]+=o:f[++d]=o:(f[++d]=null,p.push({i:d,x:bn(a,o)})),i=rd.lastIndex;return i<s.length&&(c=s.slice(i),f[d]?f[d]+=c:f[++d]=c),f.length<2?p[0]?gN(p[0].x):xN(s):(s=p.length,function(y){for(var g=0,m;g<s;++g)f[(m=p[g]).i]=m.x(y);return f.join("")})}function el(e,s){var i=typeof s,a;return s==null||i==="boolean"?af(s):(i==="number"?bn:i==="string"?(a=Gr(s))?(s=a,ka):Xx:s instanceof Gr?ka:s instanceof Date?pN:fN(s)?dN:Array.isArray(s)?hN:typeof s.valueOf!="function"&&typeof s.toString!="function"||isNaN(s)?mN:bn)(e,s)}var jm=180/Math.PI,Cd={translateX:0,translateY:0,rotate:0,skewX:0,scaleX:1,scaleY:1};function Yx(e,s,i,a,o,c){var d,f,p;return(d=Math.sqrt(e*e+s*s))&&(e/=d,s/=d),(p=e*i+s*a)&&(i-=e*p,a-=s*p),(f=Math.sqrt(i*i+a*a))&&(i/=f,a/=f,p/=f),e*a<s*i&&(e=-e,s=-s,p=-p,d=-d),{translateX:o,translateY:c,rotate:Math.atan2(s,e)*jm,skewX:Math.atan(p)*jm,scaleX:d,scaleY:f}}var Go;function yN(e){const s=new(typeof DOMMatrix=="function"?DOMMatrix:WebKitCSSMatrix)(e+"");return s.isIdentity?Cd:Yx(s.a,s.b,s.c,s.d,s.e,s.f)}function vN(e){return e==null||(Go||(Go=document.createElementNS("http://www.w3.org/2000/svg","g")),Go.setAttribute("transform",e),!(e=Go.transform.baseVal.consolidate()))?Cd:(e=e.matrix,Yx(e.a,e.b,e.c,e.d,e.e,e.f))}function Qx(e,s,i,a){function o(y){return y.length?y.pop()+" ":""}function c(y,g,m,x,j,w){if(y!==m||g!==x){var E=j.push("translate(",null,s,null,i);w.push({i:E-4,x:bn(y,m)},{i:E-2,x:bn(g,x)})}else(m||x)&&j.push("translate("+m+s+x+i)}function d(y,g,m,x){y!==g?(y-g>180?g+=360:g-y>180&&(y+=360),x.push({i:m.push(o(m)+"rotate(",null,a)-2,x:bn(y,g)})):g&&m.push(o(m)+"rotate("+g+a)}function f(y,g,m,x){y!==g?x.push({i:m.push(o(m)+"skewX(",null,a)-2,x:bn(y,g)}):g&&m.push(o(m)+"skewX("+g+a)}function p(y,g,m,x,j,w){if(y!==m||g!==x){var E=j.push(o(j)+"scale(",null,",",null,")");w.push({i:E-4,x:bn(y,m)},{i:E-2,x:bn(g,x)})}else(m!==1||x!==1)&&j.push(o(j)+"scale("+m+","+x+")")}return function(y,g){var m=[],x=[];return y=e(y),g=e(g),c(y.translateX,y.translateY,g.translateX,g.translateY,m,x),d(y.rotate,g.rotate,m,x),f(y.skewX,g.skewX,m,x),p(y.scaleX,y.scaleY,g.scaleX,g.scaleY,m,x),y=g=null,function(j){for(var w=-1,E=x.length,C;++w<E;)m[(C=x[w]).i]=C.x(j);return m.join("")}}}var jN=Qx(yN,"px, ","px)","deg)"),wN=Qx(vN,", ",")",")"),kN=1e-12;function wm(e){return((e=Math.exp(e))+1/e)/2}function NN(e){return((e=Math.exp(e))-1/e)/2}function SN(e){return((e=Math.exp(2*e))-1)/(e+1)}const aa=(function e(s,i,a){function o(c,d){var f=c[0],p=c[1],y=c[2],g=d[0],m=d[1],x=d[2],j=g-f,w=m-p,E=j*j+w*w,C,b;if(E<kN)b=Math.log(x/y)/s,C=function(O){return[f+O*j,p+O*w,y*Math.exp(s*O*b)]};else{var M=Math.sqrt(E),S=(x*x-y*y+a*E)/(2*y*i*M),z=(x*x-y*y-a*E)/(2*x*i*M),A=Math.log(Math.sqrt(S*S+1)-S),I=Math.log(Math.sqrt(z*z+1)-z);b=(I-A)/s,C=function(O){var R=O*b,V=wm(A),te=y/(i*M)*(V*SN(s*R+A)-NN(A));return[f+te*j,p+te*w,y*V/wm(s*R+A)]}}return C.duration=b*1e3*s/Math.SQRT2,C}return o.rho=function(c){var d=Math.max(.001,+c),f=d*d,p=f*f;return e(d,f,p)},o})(Math.SQRT2,2,4);var Xs=0,Gi=0,Yi=0,Kx=1e3,Na,Zi,Sa=0,Zr=0,Wa=0,ol=typeof performance=="object"&&performance.now?performance:Date,Gx=typeof window=="object"&&window.requestAnimationFrame?window.requestAnimationFrame.bind(window):function(e){setTimeout(e,17)};function cf(){return Zr||(Gx(bN),Zr=ol.now()+Wa)}function bN(){Zr=0}function ba(){this._call=this._time=this._next=null}ba.prototype=Zx.prototype={constructor:ba,restart:function(e,s,i){if(typeof e!="function")throw new TypeError("callback is not a function");i=(i==null?cf():+i)+(s==null?0:+s),!this._next&&Zi!==this&&(Zi?Zi._next=this:Na=this,Zi=this),this._call=e,this._time=i,Ed()},stop:function(){this._call&&(this._call=null,this._time=1/0,Ed())}};function Zx(e,s,i){var a=new ba;return a.restart(e,s,i),a}function CN(){cf(),++Xs;for(var e=Na,s;e;)(s=Zr-e._time)>=0&&e._call.call(void 0,s),e=e._next;--Xs}function km(){Zr=(Sa=ol.now())+Wa,Xs=Gi=0;try{CN()}finally{Xs=0,_N(),Zr=0}}function EN(){var e=ol.now(),s=e-Sa;s>Kx&&(Wa-=s,Sa=e)}function _N(){for(var e,s=Na,i,a=1/0;s;)s._call?(a>s._time&&(a=s._time),e=s,s=s._next):(i=s._next,s._next=null,s=e?e._next=i:Na=i);Zi=e,Ed(a)}function Ed(e){if(!Xs){Gi&&(Gi=clearTimeout(Gi));var s=e-Zr;s>24?(e<1/0&&(Gi=setTimeout(km,e-ol.now()-Wa)),Yi&&(Yi=clearInterval(Yi))):(Yi||(Sa=ol.now(),Yi=setInterval(EN,Kx)),Xs=1,Gx(km))}}function Nm(e,s,i){var a=new ba;return s=s==null?0:+s,a.restart(o=>{a.stop(),e(o+s)},s,i),a}var MN=Ba("start","end","cancel","interrupt"),zN=[],Jx=0,Sm=1,_d=2,ca=3,bm=4,Md=5,ua=6;function qa(e,s,i,a,o,c){var d=e.__transition;if(!d)e.__transition={};else if(i in d)return;PN(e,i,{name:s,index:a,group:o,on:MN,tween:zN,time:c.time,delay:c.delay,duration:c.duration,ease:c.ease,timer:null,state:Jx})}function uf(e,s){var i=mn(e,s);if(i.state>Jx)throw new Error("too late; already scheduled");return i}function En(e,s){var i=mn(e,s);if(i.state>ca)throw new Error("too late; already running");return i}function mn(e,s){var i=e.__transition;if(!i||!(i=i[s]))throw new Error("transition not found");return i}function PN(e,s,i){var a=e.__transition,o;a[s]=i,i.timer=Zx(c,0,i.time);function c(y){i.state=Sm,i.timer.restart(d,i.delay,i.time),i.delay<=y&&d(y-i.delay)}function d(y){var g,m,x,j;if(i.state!==Sm)return p();for(g in a)if(j=a[g],j.name===i.name){if(j.state===ca)return Nm(d);j.state===bm?(j.state=ua,j.timer.stop(),j.on.call("interrupt",e,e.__data__,j.index,j.group),delete a[g]):+g<s&&(j.state=ua,j.timer.stop(),j.on.call("cancel",e,e.__data__,j.index,j.group),delete a[g])}if(Nm(function(){i.state===ca&&(i.state=bm,i.timer.restart(f,i.delay,i.time),f(y))}),i.state=_d,i.on.call("start",e,e.__data__,i.index,i.group),i.state===_d){for(i.state=ca,o=new Array(x=i.tween.length),g=0,m=-1;g<x;++g)(j=i.tween[g].value.call(e,e.__data__,i.index,i.group))&&(o[++m]=j);o.length=m+1}}function f(y){for(var g=y<i.duration?i.ease.call(null,y/i.duration):(i.timer.restart(p),i.state=Md,1),m=-1,x=o.length;++m<x;)o[m].call(e,g);i.state===Md&&(i.on.call("end",e,e.__data__,i.index,i.group),p())}function p(){i.state=ua,i.timer.stop(),delete a[s];for(var y in a)return;delete e.__transition}}function da(e,s){var i=e.__transition,a,o,c=!0,d;if(i){s=s==null?null:s+"";for(d in i){if((a=i[d]).name!==s){c=!1;continue}o=a.state>_d&&a.state<Md,a.state=ua,a.timer.stop(),a.on.call(o?"interrupt":"cancel",e,e.__data__,a.index,a.group),delete i[d]}c&&delete e.__transition}}function RN(e){return this.each(function(){da(this,e)})}function TN(e,s){var i,a;return function(){var o=En(this,e),c=o.tween;if(c!==i){a=i=c;for(var d=0,f=a.length;d<f;++d)if(a[d].name===s){a=a.slice(),a.splice(d,1);break}}o.tween=a}}function LN(e,s,i){var a,o;if(typeof i!="function")throw new Error;return function(){var c=En(this,e),d=c.tween;if(d!==a){o=(a=d).slice();for(var f={name:s,value:i},p=0,y=o.length;p<y;++p)if(o[p].name===s){o[p]=f;break}p===y&&o.push(f)}c.tween=o}}function AN(e,s){var i=this._id;if(e+="",arguments.length<2){for(var a=mn(this.node(),i).tween,o=0,c=a.length,d;o<c;++o)if((d=a[o]).name===e)return d.value;return null}return this.each((s==null?TN:LN)(i,e,s))}function df(e,s,i){var a=e._id;return e.each(function(){var o=En(this,a);(o.value||(o.value={}))[s]=i.apply(this,arguments)}),function(o){return mn(o,a).value[s]}}function eg(e,s){var i;return(typeof s=="number"?bn:s instanceof Gr?ka:(i=Gr(s))?(s=i,ka):Xx)(e,s)}function IN(e){return function(){this.removeAttribute(e)}}function $N(e){return function(){this.removeAttributeNS(e.space,e.local)}}function DN(e,s,i){var a,o=i+"",c;return function(){var d=this.getAttribute(e);return d===o?null:d===a?c:c=s(a=d,i)}}function FN(e,s,i){var a,o=i+"",c;return function(){var d=this.getAttributeNS(e.space,e.local);return d===o?null:d===a?c:c=s(a=d,i)}}function HN(e,s,i){var a,o,c;return function(){var d,f=i(this),p;return f==null?void this.removeAttribute(e):(d=this.getAttribute(e),p=f+"",d===p?null:d===a&&p===o?c:(o=p,c=s(a=d,f)))}}function ON(e,s,i){var a,o,c;return function(){var d,f=i(this),p;return f==null?void this.removeAttributeNS(e.space,e.local):(d=this.getAttributeNS(e.space,e.local),p=f+"",d===p?null:d===a&&p===o?c:(o=p,c=s(a=d,f)))}}function BN(e,s){var i=Va(e),a=i==="transform"?wN:eg;return this.attrTween(e,typeof s=="function"?(i.local?ON:HN)(i,a,df(this,"attr."+e,s)):s==null?(i.local?$N:IN)(i):(i.local?FN:DN)(i,a,s))}function VN(e,s){return function(i){this.setAttribute(e,s.call(this,i))}}function WN(e,s){return function(i){this.setAttributeNS(e.space,e.local,s.call(this,i))}}function qN(e,s){var i,a;function o(){var c=s.apply(this,arguments);return c!==a&&(i=(a=c)&&WN(e,c)),i}return o._value=s,o}function UN(e,s){var i,a;function o(){var c=s.apply(this,arguments);return c!==a&&(i=(a=c)&&VN(e,c)),i}return o._value=s,o}function XN(e,s){var i="attr."+e;if(arguments.length<2)return(i=this.tween(i))&&i._value;if(s==null)return this.tween(i,null);if(typeof s!="function")throw new Error;var a=Va(e);return this.tween(i,(a.local?qN:UN)(a,s))}function YN(e,s){return function(){uf(this,e).delay=+s.apply(this,arguments)}}function QN(e,s){return s=+s,function(){uf(this,e).delay=s}}function KN(e){var s=this._id;return arguments.length?this.each((typeof e=="function"?YN:QN)(s,e)):mn(this.node(),s).delay}function GN(e,s){return function(){En(this,e).duration=+s.apply(this,arguments)}}function ZN(e,s){return s=+s,function(){En(this,e).duration=s}}function JN(e){var s=this._id;return arguments.length?this.each((typeof e=="function"?GN:ZN)(s,e)):mn(this.node(),s).duration}function eS(e,s){if(typeof s!="function")throw new Error;return function(){En(this,e).ease=s}}function tS(e){var s=this._id;return arguments.length?this.each(eS(s,e)):mn(this.node(),s).ease}function nS(e,s){return function(){var i=s.apply(this,arguments);if(typeof i!="function")throw new Error;En(this,e).ease=i}}function rS(e){if(typeof e!="function")throw new Error;return this.each(nS(this._id,e))}function sS(e){typeof e!="function"&&(e=Px(e));for(var s=this._groups,i=s.length,a=new Array(i),o=0;o<i;++o)for(var c=s[o],d=c.length,f=a[o]=[],p,y=0;y<d;++y)(p=c[y])&&e.call(p,p.__data__,y,c)&&f.push(p);return new Xn(a,this._parents,this._name,this._id)}function iS(e){if(e._id!==this._id)throw new Error;for(var s=this._groups,i=e._groups,a=s.length,o=i.length,c=Math.min(a,o),d=new Array(a),f=0;f<c;++f)for(var p=s[f],y=i[f],g=p.length,m=d[f]=new Array(g),x,j=0;j<g;++j)(x=p[j]||y[j])&&(m[j]=x);for(;f<a;++f)d[f]=s[f];return new Xn(d,this._parents,this._name,this._id)}function lS(e){return(e+"").trim().split(/^|\s+/).every(function(s){var i=s.indexOf(".");return i>=0&&(s=s.slice(0,i)),!s||s==="start"})}function oS(e,s,i){var a,o,c=lS(s)?uf:En;return function(){var d=c(this,e),f=d.on;f!==a&&(o=(a=f).copy()).on(s,i),d.on=o}}function aS(e,s){var i=this._id;return arguments.length<2?mn(this.node(),i).on.on(e):this.each(oS(i,e,s))}function cS(e){return function(){var s=this.parentNode;for(var i in this.__transition)if(+i!==e)return;s&&s.removeChild(this)}}function uS(){return this.on("end.remove",cS(this._id))}function dS(e){var s=this._name,i=this._id;typeof e!="function"&&(e=sf(e));for(var a=this._groups,o=a.length,c=new Array(o),d=0;d<o;++d)for(var f=a[d],p=f.length,y=c[d]=new Array(p),g,m,x=0;x<p;++x)(g=f[x])&&(m=e.call(g,g.__data__,x,f))&&("__data__"in g&&(m.__data__=g.__data__),y[x]=m,qa(y[x],s,i,x,y,mn(g,i)));return new Xn(c,this._parents,s,i)}function fS(e){var s=this._name,i=this._id;typeof e!="function"&&(e=zx(e));for(var a=this._groups,o=a.length,c=[],d=[],f=0;f<o;++f)for(var p=a[f],y=p.length,g,m=0;m<y;++m)if(g=p[m]){for(var x=e.call(g,g.__data__,m,p),j,w=mn(g,i),E=0,C=x.length;E<C;++E)(j=x[E])&&qa(j,s,i,E,x,w);c.push(x),d.push(g)}return new Xn(c,d,s,i)}var hS=wl.prototype.constructor;function pS(){return new hS(this._groups,this._parents)}function mS(e,s){var i,a,o;return function(){var c=Us(this,e),d=(this.style.removeProperty(e),Us(this,e));return c===d?null:c===i&&d===a?o:o=s(i=c,a=d)}}function tg(e){return function(){this.style.removeProperty(e)}}function xS(e,s,i){var a,o=i+"",c;return function(){var d=Us(this,e);return d===o?null:d===a?c:c=s(a=d,i)}}function gS(e,s,i){var a,o,c;return function(){var d=Us(this,e),f=i(this),p=f+"";return f==null&&(p=f=(this.style.removeProperty(e),Us(this,e))),d===p?null:d===a&&p===o?c:(o=p,c=s(a=d,f))}}function yS(e,s){var i,a,o,c="style."+s,d="end."+c,f;return function(){var p=En(this,e),y=p.on,g=p.value[c]==null?f||(f=tg(s)):void 0;(y!==i||o!==g)&&(a=(i=y).copy()).on(d,o=g),p.on=a}}function vS(e,s,i){var a=(e+="")=="transform"?jN:eg;return s==null?this.styleTween(e,mS(e,a)).on("end.style."+e,tg(e)):typeof s=="function"?this.styleTween(e,gS(e,a,df(this,"style."+e,s))).each(yS(this._id,e)):this.styleTween(e,xS(e,a,s),i).on("end.style."+e,null)}function jS(e,s,i){return function(a){this.style.setProperty(e,s.call(this,a),i)}}function wS(e,s,i){var a,o;function c(){var d=s.apply(this,arguments);return d!==o&&(a=(o=d)&&jS(e,d,i)),a}return c._value=s,c}function kS(e,s,i){var a="style."+(e+="");if(arguments.length<2)return(a=this.tween(a))&&a._value;if(s==null)return this.tween(a,null);if(typeof s!="function")throw new Error;return this.tween(a,wS(e,s,i??""))}function NS(e){return function(){this.textContent=e}}function SS(e){return function(){var s=e(this);this.textContent=s??""}}function bS(e){return this.tween("text",typeof e=="function"?SS(df(this,"text",e)):NS(e==null?"":e+""))}function CS(e){return function(s){this.textContent=e.call(this,s)}}function ES(e){var s,i;function a(){var o=e.apply(this,arguments);return o!==i&&(s=(i=o)&&CS(o)),s}return a._value=e,a}function _S(e){var s="text";if(arguments.length<1)return(s=this.tween(s))&&s._value;if(e==null)return this.tween(s,null);if(typeof e!="function")throw new Error;return this.tween(s,ES(e))}function MS(){for(var e=this._name,s=this._id,i=ng(),a=this._groups,o=a.length,c=0;c<o;++c)for(var d=a[c],f=d.length,p,y=0;y<f;++y)if(p=d[y]){var g=mn(p,s);qa(p,e,i,y,d,{time:g.time+g.delay+g.duration,delay:0,duration:g.duration,ease:g.ease})}return new Xn(a,this._parents,e,i)}function zS(){var e,s,i=this,a=i._id,o=i.size();return new Promise(function(c,d){var f={value:d},p={value:function(){--o===0&&c()}};i.each(function(){var y=En(this,a),g=y.on;g!==e&&(s=(e=g).copy(),s._.cancel.push(f),s._.interrupt.push(f),s._.end.push(p)),y.on=s}),o===0&&c()})}var PS=0;function Xn(e,s,i,a){this._groups=e,this._parents=s,this._name=i,this._id=a}function ng(){return++PS}var Fn=wl.prototype;Xn.prototype={constructor:Xn,select:dS,selectAll:fS,selectChild:Fn.selectChild,selectChildren:Fn.selectChildren,filter:sS,merge:iS,selection:pS,transition:MS,call:Fn.call,nodes:Fn.nodes,node:Fn.node,size:Fn.size,empty:Fn.empty,each:Fn.each,on:aS,attr:BN,attrTween:XN,style:vS,styleTween:kS,text:bS,textTween:_S,remove:uS,tween:AN,delay:KN,duration:JN,ease:tS,easeVarying:rS,end:zS,[Symbol.iterator]:Fn[Symbol.iterator]};function RS(e){return((e*=2)<=1?e*e*e:(e-=2)*e*e+2)/2}var TS={time:null,delay:0,duration:250,ease:RS};function LS(e,s){for(var i;!(i=e.__transition)||!(i=i[s]);)if(!(e=e.parentNode))throw new Error(`transition ${s} not found`);return i}function AS(e){var s,i;e instanceof Xn?(s=e._id,e=e._name):(s=ng(),(i=TS).time=cf(),e=e==null?null:e+"");for(var a=this._groups,o=a.length,c=0;c<o;++c)for(var d=a[c],f=d.length,p,y=0;y<f;++y)(p=d[y])&&qa(p,e,s,y,d,i||LS(p,s));return new Xn(a,this._parents,e,s)}wl.prototype.interrupt=RN;wl.prototype.transition=AS;const Zo=e=>()=>e;function IS(e,{sourceEvent:s,target:i,transform:a,dispatch:o}){Object.defineProperties(this,{type:{value:e,enumerable:!0,configurable:!0},sourceEvent:{value:s,enumerable:!0,configurable:!0},target:{value:i,enumerable:!0,configurable:!0},transform:{value:a,enumerable:!0,configurable:!0},_:{value:o}})}function Hn(e,s,i){this.k=e,this.x=s,this.y=i}Hn.prototype={constructor:Hn,scale:function(e){return e===1?this:new Hn(this.k*e,this.x,this.y)},translate:function(e,s){return e===0&s===0?this:new Hn(this.k,this.x+this.k*e,this.y+this.k*s)},apply:function(e){return[e[0]*this.k+this.x,e[1]*this.k+this.y]},applyX:function(e){return e*this.k+this.x},applyY:function(e){return e*this.k+this.y},invert:function(e){return[(e[0]-this.x)/this.k,(e[1]-this.y)/this.k]},invertX:function(e){return(e-this.x)/this.k},invertY:function(e){return(e-this.y)/this.k},rescaleX:function(e){return e.copy().domain(e.range().map(this.invertX,this).map(e.invert,e))},rescaleY:function(e){return e.copy().domain(e.range().map(this.invertY,this).map(e.invert,e))},toString:function(){return"translate("+this.x+","+this.y+") scale("+this.k+")"}};var Ua=new Hn(1,0,0);rg.prototype=Hn.prototype;function rg(e){for(;!e.__zoom;)if(!(e=e.parentNode))return Ua;return e.__zoom}function sd(e){e.stopImmediatePropagation()}function Qi(e){e.preventDefault(),e.stopImmediatePropagation()}function $S(e){return(!e.ctrlKey||e.type==="wheel")&&!e.button}function DS(){var e=this;return e instanceof SVGElement?(e=e.ownerSVGElement||e,e.hasAttribute("viewBox")?(e=e.viewBox.baseVal,[[e.x,e.y],[e.x+e.width,e.y+e.height]]):[[0,0],[e.width.baseVal.value,e.height.baseVal.value]]):[[0,0],[e.clientWidth,e.clientHeight]]}function Cm(){return this.__zoom||Ua}function FS(e){return-e.deltaY*(e.deltaMode===1?.05:e.deltaMode?1:.002)*(e.ctrlKey?10:1)}function HS(){return navigator.maxTouchPoints||"ontouchstart"in this}function OS(e,s,i){var a=e.invertX(s[0][0])-i[0][0],o=e.invertX(s[1][0])-i[1][0],c=e.invertY(s[0][1])-i[0][1],d=e.invertY(s[1][1])-i[1][1];return e.translate(o>a?(a+o)/2:Math.min(0,a)||Math.max(0,o),d>c?(c+d)/2:Math.min(0,c)||Math.max(0,d))}function sg(){var e=$S,s=DS,i=OS,a=FS,o=HS,c=[0,1/0],d=[[-1/0,-1/0],[1/0,1/0]],f=250,p=aa,y=Ba("start","zoom","end"),g,m,x,j=500,w=150,E=0,C=10;function b(P){P.property("__zoom",Cm).on("wheel.zoom",R,{passive:!1}).on("mousedown.zoom",V).on("dblclick.zoom",te).filter(o).on("touchstart.zoom",G).on("touchmove.zoom",ne).on("touchend.zoom touchcancel.zoom",Z).style("-webkit-tap-highlight-color","rgba(0,0,0,0)")}b.transform=function(P,W,q,U){var F=P.selection?P.selection():P;F.property("__zoom",Cm),P!==F?A(P,W,q,U):F.interrupt().each(function(){I(this,arguments).event(U).start().zoom(null,typeof W=="function"?W.apply(this,arguments):W).end()})},b.scaleBy=function(P,W,q,U){b.scaleTo(P,function(){var F=this.__zoom.k,D=typeof W=="function"?W.apply(this,arguments):W;return F*D},q,U)},b.scaleTo=function(P,W,q,U){b.transform(P,function(){var F=s.apply(this,arguments),D=this.__zoom,H=q==null?z(F):typeof q=="function"?q.apply(this,arguments):q,_=D.invert(H),L=typeof W=="function"?W.apply(this,arguments):W;return i(S(M(D,L),H,_),F,d)},q,U)},b.translateBy=function(P,W,q,U){b.transform(P,function(){return i(this.__zoom.translate(typeof W=="function"?W.apply(this,arguments):W,typeof q=="function"?q.apply(this,arguments):q),s.apply(this,arguments),d)},null,U)},b.translateTo=function(P,W,q,U,F){b.transform(P,function(){var D=s.apply(this,arguments),H=this.__zoom,_=U==null?z(D):typeof U=="function"?U.apply(this,arguments):U;return i(Ua.translate(_[0],_[1]).scale(H.k).translate(typeof W=="function"?-W.apply(this,arguments):-W,typeof q=="function"?-q.apply(this,arguments):-q),D,d)},U,F)};function M(P,W){return W=Math.max(c[0],Math.min(c[1],W)),W===P.k?P:new Hn(W,P.x,P.y)}function S(P,W,q){var U=W[0]-q[0]*P.k,F=W[1]-q[1]*P.k;return U===P.x&&F===P.y?P:new Hn(P.k,U,F)}function z(P){return[(+P[0][0]+ +P[1][0])/2,(+P[0][1]+ +P[1][1])/2]}function A(P,W,q,U){P.on("start.zoom",function(){I(this,arguments).event(U).start()}).on("interrupt.zoom end.zoom",function(){I(this,arguments).event(U).end()}).tween("zoom",function(){var F=this,D=arguments,H=I(F,D).event(U),_=s.apply(F,D),L=q==null?z(_):typeof q=="function"?q.apply(F,D):q,J=Math.max(_[1][0]-_[0][0],_[1][1]-_[0][1]),ee=F.__zoom,oe=typeof W=="function"?W.apply(F,D):W,de=p(ee.invert(L).concat(J/ee.k),oe.invert(L).concat(J/oe.k));return function(he){if(he===1)he=oe;else{var Q=de(he),ce=J/Q[2];he=new Hn(ce,L[0]-Q[0]*ce,L[1]-Q[1]*ce)}H.zoom(null,he)}})}function I(P,W,q){return!q&&P.__zooming||new O(P,W)}function O(P,W){this.that=P,this.args=W,this.active=0,this.sourceEvent=null,this.extent=s.apply(P,W),this.taps=0}O.prototype={event:function(P){return P&&(this.sourceEvent=P),this},start:function(){return++this.active===1&&(this.that.__zooming=this,this.emit("start")),this},zoom:function(P,W){return this.mouse&&P!=="mouse"&&(this.mouse[1]=W.invert(this.mouse[0])),this.touch0&&P!=="touch"&&(this.touch0[1]=W.invert(this.touch0[0])),this.touch1&&P!=="touch"&&(this.touch1[1]=W.invert(this.touch1[0])),this.that.__zoom=W,this.emit("zoom"),this},end:function(){return--this.active===0&&(delete this.that.__zooming,this.emit("end")),this},emit:function(P){var W=$t(this.that).datum();y.call(P,this.that,new IS(P,{sourceEvent:this.sourceEvent,target:b,transform:this.that.__zoom,dispatch:y}),W)}};function R(P,...W){if(!e.apply(this,arguments))return;var q=I(this,W).event(P),U=this.__zoom,F=Math.max(c[0],Math.min(c[1],U.k*Math.pow(2,a.apply(this,arguments)))),D=ln(P);if(q.wheel)(q.mouse[0][0]!==D[0]||q.mouse[0][1]!==D[1])&&(q.mouse[1]=U.invert(q.mouse[0]=D)),clearTimeout(q.wheel);else{if(U.k===F)return;q.mouse=[D,U.invert(D)],da(this),q.start()}Qi(P),q.wheel=setTimeout(H,w),q.zoom("mouse",i(S(M(U,F),q.mouse[0],q.mouse[1]),q.extent,d));function H(){q.wheel=null,q.end()}}function V(P,...W){if(x||!e.apply(this,arguments))return;var q=P.currentTarget,U=I(this,W,!0).event(P),F=$t(P.view).on("mousemove.zoom",L,!0).on("mouseup.zoom",J,!0),D=ln(P,q),H=P.clientX,_=P.clientY;Ox(P.view),sd(P),U.mouse=[D,this.__zoom.invert(D)],da(this),U.start();function L(ee){if(Qi(ee),!U.moved){var oe=ee.clientX-H,de=ee.clientY-_;U.moved=oe*oe+de*de>E}U.event(ee).zoom("mouse",i(S(U.that.__zoom,U.mouse[0]=ln(ee,q),U.mouse[1]),U.extent,d))}function J(ee){F.on("mousemove.zoom mouseup.zoom",null),Bx(ee.view,U.moved),Qi(ee),U.event(ee).end()}}function te(P,...W){if(e.apply(this,arguments)){var q=this.__zoom,U=ln(P.changedTouches?P.changedTouches[0]:P,this),F=q.invert(U),D=q.k*(P.shiftKey?.5:2),H=i(S(M(q,D),U,F),s.apply(this,W),d);Qi(P),f>0?$t(this).transition().duration(f).call(A,H,U,P):$t(this).call(b.transform,H,U,P)}}function G(P,...W){if(e.apply(this,arguments)){var q=P.touches,U=q.length,F=I(this,W,P.changedTouches.length===U).event(P),D,H,_,L;for(sd(P),H=0;H<U;++H)_=q[H],L=ln(_,this),L=[L,this.__zoom.invert(L),_.identifier],F.touch0?!F.touch1&&F.touch0[2]!==L[2]&&(F.touch1=L,F.taps=0):(F.touch0=L,D=!0,F.taps=1+!!g);g&&(g=clearTimeout(g)),D&&(F.taps<2&&(m=L[0],g=setTimeout(function(){g=null},j)),da(this),F.start())}}function ne(P,...W){if(this.__zooming){var q=I(this,W).event(P),U=P.changedTouches,F=U.length,D,H,_,L;for(Qi(P),D=0;D<F;++D)H=U[D],_=ln(H,this),q.touch0&&q.touch0[2]===H.identifier?q.touch0[0]=_:q.touch1&&q.touch1[2]===H.identifier&&(q.touch1[0]=_);if(H=q.that.__zoom,q.touch1){var J=q.touch0[0],ee=q.touch0[1],oe=q.touch1[0],de=q.touch1[1],he=(he=oe[0]-J[0])*he+(he=oe[1]-J[1])*he,Q=(Q=de[0]-ee[0])*Q+(Q=de[1]-ee[1])*Q;H=M(H,Math.sqrt(he/Q)),_=[(J[0]+oe[0])/2,(J[1]+oe[1])/2],L=[(ee[0]+de[0])/2,(ee[1]+de[1])/2]}else if(q.touch0)_=q.touch0[0],L=q.touch0[1];else return;q.zoom("touch",i(S(H,_,L),q.extent,d))}}function Z(P,...W){if(this.__zooming){var q=I(this,W).event(P),U=P.changedTouches,F=U.length,D,H;for(sd(P),x&&clearTimeout(x),x=setTimeout(function(){x=null},j),D=0;D<F;++D)H=U[D],q.touch0&&q.touch0[2]===H.identifier?delete q.touch0:q.touch1&&q.touch1[2]===H.identifier&&delete q.touch1;if(q.touch1&&!q.touch0&&(q.touch0=q.touch1,delete q.touch1),q.touch0)q.touch0[1]=this.__zoom.invert(q.touch0[0]);else if(q.end(),q.taps===2&&(H=ln(H,this),Math.hypot(m[0]-H[0],m[1]-H[1])<C)){var _=$t(this).on("dblclick.zoom");_&&_.apply(this,arguments)}}}return b.wheelDelta=function(P){return arguments.length?(a=typeof P=="function"?P:Zo(+P),b):a},b.filter=function(P){return arguments.length?(e=typeof P=="function"?P:Zo(!!P),b):e},b.touchable=function(P){return arguments.length?(o=typeof P=="function"?P:Zo(!!P),b):o},b.extent=function(P){return arguments.length?(s=typeof P=="function"?P:Zo([[+P[0][0],+P[0][1]],[+P[1][0],+P[1][1]]]),b):s},b.scaleExtent=function(P){return arguments.length?(c[0]=+P[0],c[1]=+P[1],b):[c[0],c[1]]},b.translateExtent=function(P){return arguments.length?(d[0][0]=+P[0][0],d[1][0]=+P[1][0],d[0][1]=+P[0][1],d[1][1]=+P[1][1],b):[[d[0][0],d[0][1]],[d[1][0],d[1][1]]]},b.constrain=function(P){return arguments.length?(i=P,b):i},b.duration=function(P){return arguments.length?(f=+P,b):f},b.interpolate=function(P){return arguments.length?(p=P,b):p},b.on=function(){var P=y.on.apply(y,arguments);return P===y?b:P},b.clickDistance=function(P){return arguments.length?(E=(P=+P)*P,b):Math.sqrt(E)},b.tapDistance=function(P){return arguments.length?(C=+P,b):C},b}const hn={error001:(e="react")=>`Seems like you have not used ${e==="svelte"?"SvelteFlowProvider":"ReactFlowProvider"} as an ancestor. Help: https://${e}flow.dev/error#001`,error002:()=>"It looks like you've created a new nodeTypes or edgeTypes object. If this wasn't on purpose please define the nodeTypes/edgeTypes outside of the component or memoize them.",error003:e=>`Node type "${e}" not found. Using fallback type "default".`,error004:()=>"The parent container needs a width and a height to render the graph.",error005:()=>"Only child nodes can use a parent extent.",error006:()=>"Can't create edge. An edge needs a source and a target.",error007:e=>`The old edge with id=${e} does not exist.`,error009:e=>`Marker type "${e}" doesn't exist.`,error008:(e,{id:s,sourceHandle:i,targetHandle:a})=>`Couldn't create edge for ${e} handle id: "${e==="source"?i:a}", edge id: ${s}.`,error010:()=>"Handle: No node id found. Make sure to only use a Handle inside a custom Node.",error011:e=>`Edge type "${e}" not found. Using fallback type "default".`,error012:e=>`Node with id "${e}" does not exist, it may have been removed. This can happen when a node is deleted before the "onNodeClick" handler is called.`,error013:(e="react")=>`It seems that you haven't loaded the styles. Please import '@xyflow/${e}/dist/style.css' or base.css to make sure everything is working properly.`,error014:()=>"useNodeConnections: No node ID found. Call useNodeConnections inside a custom Node or provide a node ID.",error015:()=>"It seems that you are trying to drag a node that is not initialized. Please use onNodesChange as explained in the docs.",error016:e=>`Edge with id "${e}" does not exist, it may have been removed. This can happen when an edge is deleted before the "onEdgeClick" handler is called.`},al=[[Number.NEGATIVE_INFINITY,Number.NEGATIVE_INFINITY],[Number.POSITIVE_INFINITY,Number.POSITIVE_INFINITY]],ig=["Enter"," ","Escape"],lg={"node.a11yDescription.default":"Press enter or space to select a node. Press delete to remove it and escape to cancel.","node.a11yDescription.keyboardDisabled":"Press enter or space to select a node. You can then use the arrow keys to move the node around. Press delete to remove it and escape to cancel.","node.a11yDescription.ariaLiveMessage":({direction:e,x:s,y:i})=>`Moved selected node ${e}. New position, x: ${s}, y: ${i}`,"edge.a11yDescription.default":"Press enter or space to select an edge. You can then press delete to remove it or escape to cancel.","controls.ariaLabel":"Control Panel","controls.zoomIn.ariaLabel":"Zoom In","controls.zoomOut.ariaLabel":"Zoom Out","controls.fitView.ariaLabel":"Fit View","controls.interactive.ariaLabel":"Toggle Interactivity","minimap.ariaLabel":"Mini Map","handle.ariaLabel":"Handle"};var Ys;(function(e){e.Strict="strict",e.Loose="loose"})(Ys||(Ys={}));var Ur;(function(e){e.Free="free",e.Vertical="vertical",e.Horizontal="horizontal"})(Ur||(Ur={}));var cl;(function(e){e.Partial="partial",e.Full="full"})(cl||(cl={}));const og={inProgress:!1,isValid:null,from:null,fromHandle:null,fromPosition:null,fromNode:null,to:null,toHandle:null,toPosition:null,toNode:null,pointer:null};var vr;(function(e){e.Bezier="default",e.Straight="straight",e.Step="step",e.SmoothStep="smoothstep",e.SimpleBezier="simplebezier"})(vr||(vr={}));var Ca;(function(e){e.Arrow="arrow",e.ArrowClosed="arrowclosed"})(Ca||(Ca={}));var we;(function(e){e.Left="left",e.Top="top",e.Right="right",e.Bottom="bottom"})(we||(we={}));const Em={[we.Left]:we.Right,[we.Right]:we.Left,[we.Top]:we.Bottom,[we.Bottom]:we.Top},ag=e=>!!e&&typeof e=="object"&&"id"in e&&"source"in e&&"target"in e,BS=e=>!!e&&typeof e=="object"&&"id"in e&&"position"in e&&!("source"in e)&&!("target"in e),ff=e=>!!e&&typeof e=="object"&&"id"in e&&"internals"in e&&!("source"in e)&&!("target"in e),Nl=(e,s=[0,0])=>{const{width:i,height:a}=xn(e),o=e.origin??s,c=i*o[0],d=a*o[1];return{x:e.position.x-c,y:e.position.y-d}},VS=(e,s={nodeOrigin:[0,0]})=>{if(e.length===0)return{x:0,y:0,width:0,height:0};let i=!1;const a=e.reduce((o,c)=>{const d=typeof c=="string";let f=!s.nodeLookup&&!d?c:void 0;return s.nodeLookup&&(f=d?s.nodeLookup.get(c):ff(c)?c:s.nodeLookup.get(c.id)),f?(i=!0,Xa(o,Ea(f,s.nodeOrigin))):o},{x:1/0,y:1/0,x2:-1/0,y2:-1/0});return i?Ya(a):{x:0,y:0,width:0,height:0}},Sl=(e,s={})=>{let i={x:1/0,y:1/0,x2:-1/0,y2:-1/0},a=!1;return e.forEach(o=>{(s.filter===void 0||s.filter(o))&&(i=Xa(i,Ea(o)),a=!0)}),a?Ya(i):{x:0,y:0,width:0,height:0}},hf=(e,s,[i,a,o]=[0,0,1],c=!1,d=!1)=>{const f=(s.x-i)/o,p=(s.y-a)/o,y=s.width/o,g=s.height/o,m=[];for(const x of e.values()){const{measured:j,selectable:w=!0,hidden:E=!1}=x;if(d&&!w||E)continue;const C=j.width??x.width??x.initialWidth??0,b=j.height??x.height??x.initialHeight??0,{x:M,y:S}=x.internals.positionAbsolute,z=fg(f,p,y,g,M,S,C,b),A=C*b,I=c&&z>0;(!x.internals.handleBounds||I||z>=A||x.dragging)&&m.push(x)}return m},WS=(e,s)=>{const i=new Set;return e.forEach(a=>{i.add(a.id)}),s.filter(a=>i.has(a.source)||i.has(a.target))};function qS(e,s){const i=new Map,a=s!=null&&s.nodes?new Set(s.nodes.map(o=>o.id)):null;return e.forEach(o=>{let c;if(s!=null&&s.includeHiddenNodes){const{width:d,height:f}=xn(o);c=d>0&&f>0}else c=!!(o.measured.width&&o.measured.height&&!o.hidden);c&&(!a||a.has(o.id))&&i.set(o.id,o)}),i}async function US({nodes:e,width:s,height:i,panZoom:a,minZoom:o,maxZoom:c},d){if(e.size===0)return!0;const f=qS(e,d),p=Sl(f),y=mf(p,s,i,(d==null?void 0:d.minZoom)??o,(d==null?void 0:d.maxZoom)??c,(d==null?void 0:d.padding)??.1);return await a.setViewport(y,{duration:d==null?void 0:d.duration,ease:d==null?void 0:d.ease,interpolate:d==null?void 0:d.interpolate}),!0}function cg({nodeId:e,nextPosition:s,nodeLookup:i,nodeOrigin:a=[0,0],nodeExtent:o,onError:c}){const d=i.get(e),f=d.parentId?i.get(d.parentId):void 0,{x:p,y}=f?f.internals.positionAbsolute:{x:0,y:0},g=d.origin??a;let m=d.extent||o;if(d.extent==="parent"&&!d.expandParent)if(!f)c==null||c("005",hn.error005());else{const{width:j,height:w}=xn(f);j&&w&&(m=[[p,y],[p+j,y+w]])}else f&&es(d.extent)&&(m=[[d.extent[0][0]+p,d.extent[0][1]+y],[d.extent[1][0]+p,d.extent[1][1]+y]]);const x=es(m)?Jr(s,m,d.measured):s;return(d.measured.width===void 0||d.measured.height===void 0)&&(c==null||c("015",hn.error015())),{position:{x:x.x-p+(d.measured.width??0)*g[0],y:x.y-y+(d.measured.height??0)*g[1]},positionAbsolute:x}}async function XS({nodesToRemove:e=[],edgesToRemove:s=[],nodes:i,edges:a,onBeforeDelete:o}){const c=new Set(e.map(x=>x.id)),d=[];for(const x of i){if(x.deletable===!1)continue;const j=c.has(x.id),w=!j&&x.parentId&&d.find(E=>E.id===x.parentId);(j||w)&&d.push(x)}const f=new Set(s.map(x=>x.id)),p=a.filter(x=>x.deletable!==!1),g=WS(d,p);for(const x of p)f.has(x.id)&&!g.find(w=>w.id===x.id)&&g.push(x);if(!o)return{edges:g,nodes:d};const m=await o({nodes:d,edges:g});return typeof m=="boolean"?m?{edges:g,nodes:d}:{edges:[],nodes:[]}:m}const Qs=(e,s=0,i=1)=>Math.min(Math.max(e,s),i),Jr=(e={x:0,y:0},s,i)=>({x:Qs(e.x,s[0][0],s[1][0]-((i==null?void 0:i.width)??0)),y:Qs(e.y,s[0][1],s[1][1]-((i==null?void 0:i.height)??0))});function ug(e,s,i){const{width:a,height:o}=xn(i),{x:c,y:d}=i.internals.positionAbsolute;return Jr(e,[[c,d],[c+a,d+o]],s)}const _m=(e,s,i)=>e<s?Qs(Math.abs(e-s),1,s)/s:e>i?-Qs(Math.abs(e-i),1,s)/s:0,pf=(e,s,i=15,a=40)=>{const o=_m(e.x,a,s.width-a)*i,c=_m(e.y,a,s.height-a)*i;return[o,c]},Xa=(e,s)=>({x:Math.min(e.x,s.x),y:Math.min(e.y,s.y),x2:Math.max(e.x2,s.x2),y2:Math.max(e.y2,s.y2)}),zd=({x:e,y:s,width:i,height:a})=>({x:e,y:s,x2:e+i,y2:s+a}),Ya=({x:e,y:s,x2:i,y2:a})=>({x:e,y:s,width:i-e,height:a-s}),ul=(e,s=[0,0])=>{var o,c;const{x:i,y:a}=ff(e)?e.internals.positionAbsolute:Nl(e,s);return{x:i,y:a,width:((o=e.measured)==null?void 0:o.width)??e.width??e.initialWidth??0,height:((c=e.measured)==null?void 0:c.height)??e.height??e.initialHeight??0}},Ea=(e,s=[0,0])=>{var o,c;const{x:i,y:a}=ff(e)?e.internals.positionAbsolute:Nl(e,s);return{x:i,y:a,x2:i+(((o=e.measured)==null?void 0:o.width)??e.width??e.initialWidth??0),y2:a+(((c=e.measured)==null?void 0:c.height)??e.height??e.initialHeight??0)}},dg=(e,s)=>Ya(Xa(zd(e),zd(s))),fg=(e,s,i,a,o,c,d,f)=>{const p=Math.max(0,Math.min(e+i,o+d)-Math.max(e,o)),y=Math.max(0,Math.min(s+a,c+f)-Math.max(s,c));return Math.ceil(p*y)},_a=(e,s)=>fg(e.x,e.y,e.width,e.height,s.x,s.y,s.width,s.height),Mm=e=>cn(e.width)&&cn(e.height)&&cn(e.x)&&cn(e.y),cn=e=>!isNaN(e)&&isFinite(e),hg=(e,s)=>(i,a)=>{},bl=(e,s=[1,1])=>({x:s[0]*Math.round(e.x/s[0]),y:s[1]*Math.round(e.y/s[1])}),Cl=({x:e,y:s},[i,a,o],c=!1,d=[1,1])=>{const f={x:(e-i)/o,y:(s-a)/o};return c?bl(f,d):f},Ks=({x:e,y:s},[i,a,o])=>({x:e*o+i,y:s*o+a});function Ts(e,s){if(typeof e=="number")return Math.floor((s-s/(1+e))*.5);if(typeof e=="string"&&e.endsWith("px")){const i=parseFloat(e);if(!Number.isNaN(i))return Math.floor(i)}if(typeof e=="string"&&e.endsWith("%")){const i=parseFloat(e);if(!Number.isNaN(i))return Math.floor(s*i*.01)}return console.error(`The padding value "${e}" is invalid. Please provide a number or a string with a valid unit (px or %).`),0}function YS(e,s,i){if(typeof e=="string"||typeof e=="number"){const a=Ts(e,i),o=Ts(e,s);return{top:a,right:o,bottom:a,left:o,x:o*2,y:a*2}}if(typeof e=="object"){const a=Ts(e.top??e.y??0,i),o=Ts(e.bottom??e.y??0,i),c=Ts(e.left??e.x??0,s),d=Ts(e.right??e.x??0,s);return{top:a,right:d,bottom:o,left:c,x:c+d,y:a+o}}return{top:0,right:0,bottom:0,left:0,x:0,y:0}}function QS(e,s,i,a,o,c){const{x:d,y:f}=Ks(e,[s,i,a]),{x:p,y}=Ks({x:e.x+e.width,y:e.y+e.height},[s,i,a]),g=o-p,m=c-y;return{left:Math.floor(d),top:Math.floor(f),right:Math.floor(g),bottom:Math.floor(m)}}const mf=(e,s,i,a,o,c)=>{const d=YS(c,s,i),f=(s-d.x)/e.width,p=(i-d.y)/e.height,y=Math.min(f,p),g=Qs(y,a,o),m=e.x+e.width/2,x=e.y+e.height/2,j=s/2-m*g,w=i/2-x*g,E=QS(e,j,w,g,s,i),C={left:Math.min(E.left-d.left,0),top:Math.min(E.top-d.top,0),right:Math.min(E.right-d.right,0),bottom:Math.min(E.bottom-d.bottom,0)};return{x:j-C.left+C.right,y:w-C.top+C.bottom,zoom:g}},dl=()=>{var e;return typeof navigator<"u"&&((e=navigator==null?void 0:navigator.userAgent)==null?void 0:e.indexOf("Mac"))>=0};function es(e){return e!=null&&e!=="parent"}function xn(e){var s,i;return{width:((s=e.measured)==null?void 0:s.width)??e.width??e.initialWidth??0,height:((i=e.measured)==null?void 0:i.height)??e.height??e.initialHeight??0}}function pg(e){var s,i;return(((s=e.measured)==null?void 0:s.width)??e.width??e.initialWidth)!==void 0&&(((i=e.measured)==null?void 0:i.height)??e.height??e.initialHeight)!==void 0}function mg(e,s={width:0,height:0},i,a,o){const c={...e},d=a.get(i);if(d){const f=d.origin||o;c.x+=d.internals.positionAbsolute.x-(s.width??0)*f[0],c.y+=d.internals.positionAbsolute.y-(s.height??0)*f[1]}return c}function zm(e,s){if(e.size!==s.size)return!1;for(const i of e)if(!s.has(i))return!1;return!0}function KS(){let e,s;return{promise:new Promise((a,o)=>{e=a,s=o}),resolve:e,reject:s}}function GS(e){return{...lg,...e||{}}}function xg(e){return e===null?null:e?"valid":"invalid"}function tl(e,{snapGrid:s=[0,0],snapToGrid:i=!1,transform:a,containerBounds:o}){const{x:c,y:d}=un(e),f=Cl({x:c-((o==null?void 0:o.left)??0),y:d-((o==null?void 0:o.top)??0)},a),{x:p,y}=i?bl(f,s):f;return{xSnapped:p,ySnapped:y,...f}}const xf=e=>({width:e.offsetWidth,height:e.offsetHeight}),gg=e=>{var s;return((s=e==null?void 0:e.getRootNode)==null?void 0:s.call(e))||(window==null?void 0:window.document)},ZS=["INPUT","SELECT","TEXTAREA"];function yg(e){var a,o;const s=((o=(a=e.composedPath)==null?void 0:a.call(e))==null?void 0:o[0])||e.target;return(s==null?void 0:s.nodeType)!==1?!1:ZS.includes(s.nodeName)||s.hasAttribute("contenteditable")||!!s.closest(".nokey")}const vg=e=>"clientX"in e,un=(e,s)=>{var c,d;const i=vg(e),a=i?e.clientX:(c=e.touches)==null?void 0:c[0].clientX,o=i?e.clientY:(d=e.touches)==null?void 0:d[0].clientY;return{x:a-((s==null?void 0:s.left)??0),y:o-((s==null?void 0:s.top)??0)}},Pm=(e,s,i,a,o)=>{const c=s.querySelectorAll(`.${e}`);return!c||!c.length?null:Array.from(c).map(d=>{const f=d.getBoundingClientRect();return{id:d.getAttribute("data-handleid"),type:e,nodeId:o,position:d.getAttribute("data-handlepos"),x:(f.left-i.left)/a,y:(f.top-i.top)/a,...xf(d)}})};function jg({sourceX:e,sourceY:s,targetX:i,targetY:a,sourceControlX:o,sourceControlY:c,targetControlX:d,targetControlY:f}){const p=e*.125+o*.375+d*.375+i*.125,y=s*.125+c*.375+f*.375+a*.125,g=Math.abs(p-e),m=Math.abs(y-s);return[p,y,g,m]}function Jo(e,s){return e>=0?.5*e:s*25*Math.sqrt(-e)}function Rm({pos:e,x1:s,y1:i,x2:a,y2:o,c}){switch(e){case we.Left:return[s-Jo(s-a,c),i];case we.Right:return[s+Jo(a-s,c),i];case we.Top:return[s,i-Jo(i-o,c)];case we.Bottom:return[s,i+Jo(o-i,c)]}}function wg({sourceX:e,sourceY:s,sourcePosition:i=we.Bottom,targetX:a,targetY:o,targetPosition:c=we.Top,curvature:d=.25}){const[f,p]=Rm({pos:i,x1:e,y1:s,x2:a,y2:o,c:d}),[y,g]=Rm({pos:c,x1:a,y1:o,x2:e,y2:s,c:d}),[m,x,j,w]=jg({sourceX:e,sourceY:s,targetX:a,targetY:o,sourceControlX:f,sourceControlY:p,targetControlX:y,targetControlY:g});return[`M${e},${s} C${f},${p} ${y},${g} ${a},${o}`,m,x,j,w]}function kg({sourceX:e,sourceY:s,targetX:i,targetY:a}){const o=Math.abs(i-e)/2,c=i<e?i+o:i-o,d=Math.abs(a-s)/2,f=a<s?a+d:a-d;return[c,f,o,d]}function JS({sourceNode:e,targetNode:s,selected:i=!1,zIndex:a=0,elevateOnSelect:o=!1,zIndexMode:c="basic"}){if(c==="manual")return a;const d=o&&i?a+1e3:a,f=Math.max(e.parentId||o&&e.selected?e.internals.z:0,s.parentId||o&&s.selected?s.internals.z:0);return d+f}function e4({sourceNode:e,targetNode:s,width:i,height:a,transform:o}){const c=Xa(Ea(e),Ea(s));c.x===c.x2&&(c.x2+=1),c.y===c.y2&&(c.y2+=1);const d={x:-o[0]/o[2],y:-o[1]/o[2],width:i/o[2],height:a/o[2]};return _a(d,Ya(c))>0}const t4=({source:e,sourceHandle:s,target:i,targetHandle:a})=>`xy-edge__${e}${s||""}-${i}${a||""}`,n4=(e,s)=>s.some(i=>i.source===e.source&&i.target===e.target&&(i.sourceHandle===e.sourceHandle||!i.sourceHandle&&!e.sourceHandle)&&(i.targetHandle===e.targetHandle||!i.targetHandle&&!e.targetHandle)),r4=(e,s,i={})=>{var c;if(!e.source||!e.target)return(c=i.onError)==null||c.call(i,"006",hn.error006()),s;const a=i.getEdgeId||t4;let o;return ag(e)?o={...e}:o={...e,id:a(e)},n4(o,s)?s:(o.sourceHandle===null&&delete o.sourceHandle,o.targetHandle===null&&delete o.targetHandle,s.concat(o))};function Ng({sourceX:e,sourceY:s,targetX:i,targetY:a}){const[o,c,d,f]=kg({sourceX:e,sourceY:s,targetX:i,targetY:a});return[`M ${e},${s}L ${i},${a}`,o,c,d,f]}const Tm={[we.Left]:{x:-1,y:0},[we.Right]:{x:1,y:0},[we.Top]:{x:0,y:-1},[we.Bottom]:{x:0,y:1}},s4=({source:e,sourcePosition:s=we.Bottom,target:i})=>s===we.Left||s===we.Right?e.x<i.x?{x:1,y:0}:{x:-1,y:0}:e.y<i.y?{x:0,y:1}:{x:0,y:-1},Lm=(e,s)=>Math.sqrt(Math.pow(s.x-e.x,2)+Math.pow(s.y-e.y,2));function i4({source:e,sourcePosition:s=we.Bottom,target:i,targetPosition:a=we.Top,center:o,offset:c,stepPosition:d}){const f=Tm[s],p=Tm[a],y={x:e.x+f.x*c,y:e.y+f.y*c},g={x:i.x+p.x*c,y:i.y+p.y*c},m=s4({source:y,sourcePosition:s,target:g}),x=m.x!==0?"x":"y",j=m[x];let w=[],E,C;const b={x:0,y:0},M={x:0,y:0},[,,S,z]=kg({sourceX:e.x,sourceY:e.y,targetX:i.x,targetY:i.y});if(f[x]*p[x]===-1){x==="x"?(E=o.x??y.x+(g.x-y.x)*d,C=o.y??(y.y+g.y)/2):(E=o.x??(y.x+g.x)/2,C=o.y??y.y+(g.y-y.y)*d);const R=[{x:E,y:y.y},{x:E,y:g.y}],V=[{x:y.x,y:C},{x:g.x,y:C}];f[x]===j?w=x==="x"?R:V:w=x==="x"?V:R}else{const R=[{x:y.x,y:g.y}],V=[{x:g.x,y:y.y}];if(x==="x"?w=f.x===j?V:R:w=f.y===j?R:V,s===a){const P=Math.abs(e[x]-i[x]);if(P<=c){const W=Math.min(c-1,c-P);f[x]===j?b[x]=(y[x]>e[x]?-1:1)*W:M[x]=(g[x]>i[x]?-1:1)*W}}if(s!==a){const P=x==="x"?"y":"x",W=f[x]===p[P],q=y[P]>g[P],U=y[P]<g[P];(f[x]===1&&(!W&&q||W&&U)||f[x]!==1&&(!W&&U||W&&q))&&(w=x==="x"?R:V)}const te={x:y.x+b.x,y:y.y+b.y},G={x:g.x+M.x,y:g.y+M.y},ne=Math.max(Math.abs(te.x-w[0].x),Math.abs(G.x-w[0].x)),Z=Math.max(Math.abs(te.y-w[0].y),Math.abs(G.y-w[0].y));ne>=Z?(E=(te.x+G.x)/2,C=w[0].y):(E=w[0].x,C=(te.y+G.y)/2)}const A={x:y.x+b.x,y:y.y+b.y},I={x:g.x+M.x,y:g.y+M.y};return[[e,...A.x!==w[0].x||A.y!==w[0].y?[A]:[],...w,...I.x!==w[w.length-1].x||I.y!==w[w.length-1].y?[I]:[],i],E,C,S,z]}function l4(e,s,i,a){const o=Math.min(Lm(e,s)/2,Lm(s,i)/2,a),{x:c,y:d}=s;if(e.x===c&&c===i.x||e.y===d&&d===i.y)return`L${c} ${d}`;if(e.y===d){const y=e.x<i.x?-1:1,g=e.y<i.y?1:-1;return`L ${c+o*y},${d}Q ${c},${d} ${c},${d+o*g}`}const f=e.x<i.x?1:-1,p=e.y<i.y?-1:1;return`L ${c},${d+o*p}Q ${c},${d} ${c+o*f},${d}`}function Pd({sourceX:e,sourceY:s,sourcePosition:i=we.Bottom,targetX:a,targetY:o,targetPosition:c=we.Top,borderRadius:d=5,centerX:f,centerY:p,offset:y=20,stepPosition:g=.5}){const[m,x,j,w,E]=i4({source:{x:e,y:s},sourcePosition:i,target:{x:a,y:o},targetPosition:c,center:{x:f,y:p},offset:y,stepPosition:g});let C=`M${m[0].x} ${m[0].y}`;for(let b=1;b<m.length-1;b++)C+=l4(m[b-1],m[b],m[b+1],d);return C+=`L${m[m.length-1].x} ${m[m.length-1].y}`,[C,x,j,w,E]}function Am(e){var s;return e&&!!(e.internals.handleBounds||(s=e.handles)!=null&&s.length)&&!!(e.measured.width||e.width||e.initialWidth)}function o4(e){var m;const{sourceNode:s,targetNode:i}=e;if(!Am(s)||!Am(i))return null;const a=s.internals.handleBounds||Im(s.handles),o=i.internals.handleBounds||Im(i.handles),c=$m((a==null?void 0:a.source)??[],e.sourceHandle),d=$m(e.connectionMode===Ys.Strict?(o==null?void 0:o.target)??[]:((o==null?void 0:o.target)??[]).concat((o==null?void 0:o.source)??[]),e.targetHandle);if(!c||!d)return(m=e.onError)==null||m.call(e,"008",hn.error008(c?"target":"source",{id:e.id,sourceHandle:e.sourceHandle,targetHandle:e.targetHandle})),null;const f=(c==null?void 0:c.position)||we.Bottom,p=(d==null?void 0:d.position)||we.Top,y=ts(s,c,f),g=ts(i,d,p);return{sourceX:y.x,sourceY:y.y,targetX:g.x,targetY:g.y,sourcePosition:f,targetPosition:p}}function Im(e){if(!e)return null;const s=[],i=[];for(const a of e)a.width=a.width??1,a.height=a.height??1,a.type==="source"?s.push(a):a.type==="target"&&i.push(a);return{source:s,target:i}}function ts(e,s,i=we.Left,a=!1){const o=((s==null?void 0:s.x)??0)+e.internals.positionAbsolute.x,c=((s==null?void 0:s.y)??0)+e.internals.positionAbsolute.y,{width:d,height:f}=s??xn(e);if(a)return{x:o+d/2,y:c+f/2};switch((s==null?void 0:s.position)??i){case we.Top:return{x:o+d/2,y:c};case we.Right:return{x:o+d,y:c+f/2};case we.Bottom:return{x:o+d/2,y:c+f};case we.Left:return{x:o,y:c+f/2}}}function $m(e,s){return e&&(s?e.find(i=>i.id===s):e[0])||null}function Rd(e,s){return e?typeof e=="string"?e:`${s?`${s}__`:""}${Object.keys(e).sort().map(a=>`${a}=${e[a]}`).join("&")}`:""}function a4(e,{id:s,defaultColor:i,defaultMarkerStart:a,defaultMarkerEnd:o}){const c=new Set;return e.reduce((d,f)=>([f.markerStart||a,f.markerEnd||o].forEach(p=>{if(p&&typeof p=="object"){const y=Rd(p,s);c.has(y)||(d.push({id:y,color:p.color||i,...p}),c.add(y))}}),d),[]).sort((d,f)=>d.id.localeCompare(f.id))}const Sg=1e3,c4=10,gf={nodeOrigin:[0,0],nodeExtent:al,elevateNodesOnSelect:!0,zIndexMode:"basic",defaults:{}},u4={...gf,checkEquality:!0};function yf(e,s){const i={...e};for(const a in s)s[a]!==void 0&&(i[a]=s[a]);return i}function d4(e,s,i){const a=yf(gf,i);for(const o of e.values())if(o.parentId)jf(o,e,s,a);else{const c=Nl(o,a.nodeOrigin),d=es(o.extent)?o.extent:a.nodeExtent,f=Jr(c,d,xn(o));o.internals.positionAbsolute=f}}function f4(e,s){if(!e.handles)return e.measured?s==null?void 0:s.internals.handleBounds:void 0;const i=[],a=[];for(const o of e.handles){const c={id:o.id,width:o.width??1,height:o.height??1,nodeId:e.id,x:o.x,y:o.y,position:o.position,type:o.type};o.type==="source"?i.push(c):o.type==="target"&&a.push(c)}return{source:i,target:a}}function vf(e){return e==="manual"}function Td(e,s,i,a={}){var g,m;const o=yf(u4,a),c={i:0},d=new Map(s),f=o!=null&&o.elevateNodesOnSelect&&!vf(o.zIndexMode)?Sg:0;let p=e.length>0,y=!1;s.clear(),i.clear();for(const x of e){let j=d.get(x.id);if(o.checkEquality&&x===(j==null?void 0:j.internals.userNode))s.set(x.id,j);else{const w=Nl(x,o.nodeOrigin),E=es(x.extent)?x.extent:o.nodeExtent,C=Jr(w,E,xn(x));j={...o.defaults,...x,measured:{width:(g=x.measured)==null?void 0:g.width,height:(m=x.measured)==null?void 0:m.height},internals:{positionAbsolute:C,handleBounds:f4(x,j),z:bg(x,f,o.zIndexMode),userNode:x}},s.set(x.id,j)}(j.measured===void 0||j.measured.width===void 0||j.measured.height===void 0)&&!j.hidden&&(p=!1),x.parentId&&jf(j,s,i,a,c),y||(y=x.selected??!1)}return{nodesInitialized:p,hasSelectedNodes:y}}function h4(e,s){if(!e.parentId)return;const i=s.get(e.parentId);i?i.set(e.id,e):s.set(e.parentId,new Map([[e.id,e]]))}function jf(e,s,i,a,o){const{elevateNodesOnSelect:c,nodeOrigin:d,nodeExtent:f,zIndexMode:p}=yf(gf,a),y=e.parentId,g=s.get(y);if(!g){console.warn(`Parent node ${y} not found. Please make sure that parent nodes are in front of their child nodes in the nodes array.`);return}h4(e,i),o&&!g.parentId&&g.internals.rootParentIndex===void 0&&p==="auto"&&(g.internals.rootParentIndex=++o.i,g.internals.z=g.internals.z+o.i*c4),o&&g.internals.rootParentIndex!==void 0&&(o.i=g.internals.rootParentIndex);const m=c&&!vf(p)?Sg:0,{x,y:j,z:w}=p4(e,g,d,f,m,p),{positionAbsolute:E}=e.internals,C=x!==E.x||j!==E.y;(C||w!==e.internals.z)&&s.set(e.id,{...e,internals:{...e.internals,positionAbsolute:C?{x,y:j}:E,z:w}})}function bg(e,s,i){const a=cn(e.zIndex)?e.zIndex:0;return vf(i)?a:a+(e.selected?s:0)}function p4(e,s,i,a,o,c){const{x:d,y:f}=s.internals.positionAbsolute,p=xn(e),y=Nl(e,i),g=es(e.extent)?Jr(y,e.extent,p):y;let m=Jr({x:d+g.x,y:f+g.y},a,p);e.extent==="parent"&&(m=ug(m,p,s));const x=bg(e,o,c),j=s.internals.z??0;return{x:m.x,y:m.y,z:j>=x?j+1:x}}function wf(e,s,i,a=[0,0]){var d;const o=[],c=new Map;for(const f of e){const p=s.get(f.parentId);if(!p)continue;const y=((d=c.get(f.parentId))==null?void 0:d.expandedRect)??ul(p),g=dg(y,f.rect);c.set(f.parentId,{expandedRect:g,parent:p})}return c.size>0&&c.forEach(({expandedRect:f,parent:p},y)=>{var S;const g=p.internals.positionAbsolute,m=xn(p),x=p.origin??a,j=f.x<g.x?Math.round(Math.abs(g.x-f.x)):0,w=f.y<g.y?Math.round(Math.abs(g.y-f.y)):0,E=Math.max(m.width,Math.round(f.width)),C=Math.max(m.height,Math.round(f.height)),b=(E-m.width)*x[0],M=(C-m.height)*x[1];(j>0||w>0||b||M)&&(o.push({id:y,type:"position",position:{x:p.position.x-j+b,y:p.position.y-w+M}}),(S=i.get(y))==null||S.forEach(z=>{e.some(A=>A.id===z.id)||o.push({id:z.id,type:"position",position:{x:z.position.x+j,y:z.position.y+w}})})),(m.width<f.width||m.height<f.height||j||w)&&o.push({id:y,type:"dimensions",setAttributes:!0,dimensions:{width:E+(j?x[0]*j-b:0),height:C+(w?x[1]*w-M:0)}})}),o}function m4(e,s,i,a,o,c,d){const f=a==null?void 0:a.querySelector(".xyflow__viewport");let p=!1;if(!f)return{changes:[],updatedInternals:p};const y=[],g=window.getComputedStyle(f),{m22:m}=new window.DOMMatrixReadOnly(g.transform),x=[];for(const j of e.values()){const w=s.get(j.id);if(!w)continue;if(w.hidden){s.set(w.id,{...w,internals:{...w.internals,handleBounds:void 0}}),p=!0;continue}const E=xf(j.nodeElement),C=w.measured.width!==E.width||w.measured.height!==E.height;if(!!(E.width&&E.height&&(C||!w.internals.handleBounds||j.force))){const M=j.nodeElement.getBoundingClientRect(),S=es(w.extent)?w.extent:c;let{positionAbsolute:z}=w.internals;if(w.parentId&&w.extent==="parent"){const I=s.get(w.parentId);I&&(z=ug(z,E,I))}else S&&(z=Jr(z,S,E));const A={...w,measured:E,internals:{...w.internals,positionAbsolute:z,handleBounds:{source:Pm("source",j.nodeElement,M,m,w.id),target:Pm("target",j.nodeElement,M,m,w.id)}}};s.set(w.id,A),w.parentId&&jf(A,s,i,{nodeOrigin:o,zIndexMode:d}),p=!0,C&&(y.push({id:w.id,type:"dimensions",dimensions:E}),w.expandParent&&w.parentId&&x.push({id:w.id,parentId:w.parentId,rect:ul(A,o)}))}}if(x.length>0){const j=wf(x,s,i,o);y.push(...j)}return{changes:y,updatedInternals:p}}async function x4({delta:e,panZoom:s,transform:i,translateExtent:a,width:o,height:c}){if(!s||!e.x&&!e.y)return!1;const d=await s.setViewportConstrained({x:i[0]+e.x,y:i[1]+e.y,zoom:i[2]},[[0,0],[o,c]],a);return!!d&&(d.x!==i[0]||d.y!==i[1]||d.k!==i[2])}function Dm(e,s,i,a,o,c){let d=o;const f=a.get(d)||new Map;a.set(d,f.set(i,s)),d=`${o}-${e}`;const p=a.get(d)||new Map;if(a.set(d,p.set(i,s)),c){d=`${o}-${e}-${c}`;const y=a.get(d)||new Map;a.set(d,y.set(i,s))}}function Cg(e,s,i){e.clear(),s.clear();for(const a of i){const{source:o,target:c,sourceHandle:d=null,targetHandle:f=null}=a,p={edgeId:a.id,source:o,target:c,sourceHandle:d,targetHandle:f},y=`${o}-${d}--${c}-${f}`,g=`${c}-${f}--${o}-${d}`;Dm("source",p,g,e,o,d),Dm("target",p,y,e,c,f),s.set(a.id,a)}}function Eg(e,s){if(!e.parentId)return!1;const i=s.get(e.parentId);return i?i.selected?!0:Eg(i,s):!1}function Fm(e,s,i){var o;let a=e;do{if((o=a==null?void 0:a.matches)!=null&&o.call(a,s))return!0;if(a===i)return!1;a=a==null?void 0:a.parentElement}while(a);return!1}function g4(e,s,i,a){const o=new Map;for(const[c,d]of e)if((d.selected||d.id===a)&&(!d.parentId||!Eg(d,e))&&(d.draggable||s&&typeof d.draggable>"u")){const f=e.get(c);f&&o.set(c,{id:c,position:f.position||{x:0,y:0},distance:{x:i.x-f.internals.positionAbsolute.x,y:i.y-f.internals.positionAbsolute.y},extent:f.extent,parentId:f.parentId,origin:f.origin,expandParent:f.expandParent,internals:{positionAbsolute:f.internals.positionAbsolute||{x:0,y:0}},measured:{width:f.measured.width??0,height:f.measured.height??0}})}return o}function id({nodeId:e,dragItems:s,nodeLookup:i,dragging:a=!0}){var d,f,p;const o=[];for(const[y,g]of s){const m=(d=i.get(y))==null?void 0:d.internals.userNode;m&&o.push({...m,position:g.position,dragging:a})}if(!e)return[o[0],o];const c=(f=i.get(e))==null?void 0:f.internals.userNode;return[c?{...c,position:((p=s.get(e))==null?void 0:p.position)||c.position,dragging:a}:o[0],o]}function y4({dragItems:e,snapGrid:s,x:i,y:a}){const o=e.values().next().value;if(!o)return null;const c={x:i-o.distance.x,y:a-o.distance.y},d=bl(c,s);return{x:d.x-c.x,y:d.y-c.y}}function v4({onNodeMouseDown:e,getStoreItems:s,onDragStart:i,onDrag:a,onDragStop:o}){let c={x:null,y:null},d=0,f=new Map,p=!1,y={x:0,y:0},g=null,m=!1,x=null,j=!1,w=!1,E=null;function C({noDragClassName:M,handleSelector:S,domNode:z,isSelectable:A,nodeId:I,nodeClickDistance:O=0}){x=$t(z);function R({x:ne,y:Z}){const{nodeLookup:P,nodeExtent:W,snapGrid:q,snapToGrid:U,nodeOrigin:F,onNodeDrag:D,onSelectionDrag:H,onError:_,updateNodePositions:L}=s();c={x:ne,y:Z};let J=!1;const ee=f.size>1,oe=ee&&W?zd(Sl(f)):null,de=ee&&U?y4({dragItems:f,snapGrid:q,x:ne,y:Z}):null;for(const[he,Q]of f){if(!P.has(he))continue;let ce={x:ne-Q.distance.x,y:Z-Q.distance.y};U&&(ce=de?{x:Math.round(ce.x+de.x),y:Math.round(ce.y+de.y)}:bl(ce,q));let xe=null;if(ee&&W&&!Q.extent&&oe){const{positionAbsolute:Ne}=Q.internals,Ce=Ne.x-oe.x+W[0][0],_e=Ne.x+Q.measured.width-oe.x2+W[1][0],ze=Ne.y-oe.y+W[0][1],$e=Ne.y+Q.measured.height-oe.y2+W[1][1];xe=[[Ce,ze],[_e,$e]]}const{position:ke,positionAbsolute:je}=cg({nodeId:he,nextPosition:ce,nodeLookup:P,nodeExtent:xe||W,nodeOrigin:F,onError:_});J=J||Q.position.x!==ke.x||Q.position.y!==ke.y,Q.position=ke,Q.internals.positionAbsolute=je}if(w=w||J,!!J&&(L(f,!0),E&&(a||D||!I&&H))){const[he,Q]=id({nodeId:I,dragItems:f,nodeLookup:P});a==null||a(E,f,he,Q),D==null||D(E,he,Q),I||H==null||H(E,Q)}}async function V(){if(!g)return;const{transform:ne,panBy:Z,autoPanSpeed:P,autoPanOnNodeDrag:W}=s();if(!W){p=!1,cancelAnimationFrame(d);return}const[q,U]=pf(y,g,P);(q!==0||U!==0)&&(c.x=(c.x??0)-q/ne[2],c.y=(c.y??0)-U/ne[2],await Z({x:q,y:U})&&R(c)),d=requestAnimationFrame(V)}function te(ne){var ee;const{nodeLookup:Z,multiSelectionActive:P,nodesDraggable:W,transform:q,snapGrid:U,snapToGrid:F,selectNodesOnDrag:D,onNodeDragStart:H,onSelectionDragStart:_,unselectNodesAndEdges:L}=s();m=!0,(!D||!A)&&!P&&I&&((ee=Z.get(I))!=null&&ee.selected||L()),A&&D&&I&&(e==null||e(I));const J=tl(ne.sourceEvent,{transform:q,snapGrid:U,snapToGrid:F,containerBounds:g});if(c=J,f=g4(Z,W,J,I),f.size>0&&(i||H||!I&&_)){const[oe,de]=id({nodeId:I,dragItems:f,nodeLookup:Z});i==null||i(ne.sourceEvent,f,oe,de),H==null||H(ne.sourceEvent,oe,de),I||_==null||_(ne.sourceEvent,de)}}const G=Vx().clickDistance(O).on("start",ne=>{const{domNode:Z,nodeDragThreshold:P,transform:W,snapGrid:q,snapToGrid:U}=s();g=(Z==null?void 0:Z.getBoundingClientRect())||null,j=!1,w=!1,E=ne.sourceEvent,P===0&&te(ne),c=tl(ne.sourceEvent,{transform:W,snapGrid:q,snapToGrid:U,containerBounds:g}),y=un(ne.sourceEvent,g)}).on("drag",ne=>{const{autoPanOnNodeDrag:Z,transform:P,snapGrid:W,snapToGrid:q,nodeDragThreshold:U,nodeLookup:F}=s(),D=tl(ne.sourceEvent,{transform:P,snapGrid:W,snapToGrid:q,containerBounds:g});if(E=ne.sourceEvent,(ne.sourceEvent.type==="touchmove"&&ne.sourceEvent.touches.length>1||I&&!F.has(I))&&(j=!0),!j){if(!p&&Z&&m&&(p=!0,V()),!m){const H=un(ne.sourceEvent,g),_=H.x-y.x,L=H.y-y.y;Math.sqrt(_*_+L*L)>U&&te(ne)}(c.x!==D.xSnapped||c.y!==D.ySnapped)&&f&&m&&(y=un(ne.sourceEvent,g),R(D))}}).on("end",ne=>{if(!m||j){j&&f.size>0&&s().updateNodePositions(f,!1);return}if(p=!1,m=!1,cancelAnimationFrame(d),f.size>0){const{nodeLookup:Z,updateNodePositions:P,onNodeDragStop:W,onSelectionDragStop:q}=s();if(w&&(P(f,!1),w=!1),o||W||!I&&q){const[U,F]=id({nodeId:I,dragItems:f,nodeLookup:Z,dragging:!1});o==null||o(ne.sourceEvent,f,U,F),W==null||W(ne.sourceEvent,U,F),I||q==null||q(ne.sourceEvent,F)}}}).filter(ne=>{const Z=ne.target;return!ne.button&&(!M||!Fm(Z,`.${M}`,z))&&(!S||Fm(Z,S,z))});x.call(G)}function b(){x==null||x.on(".drag",null)}return{update:C,destroy:b}}function j4(e,s,i){const a=[],o={x:e.x-i,y:e.y-i,width:i*2,height:i*2};for(const c of s.values())_a(o,ul(c))>0&&a.push(c);return a}const w4=250;function k4(e,s,i,a){var f,p;let o=[],c=1/0;const d=j4(e,i,s+w4);for(const y of d){const g=[...((f=y.internals.handleBounds)==null?void 0:f.source)??[],...((p=y.internals.handleBounds)==null?void 0:p.target)??[]];for(const m of g){if(a.nodeId===m.nodeId&&a.type===m.type&&a.id===m.id)continue;const{x,y:j}=ts(y,m,m.position,!0),w=Math.sqrt(Math.pow(x-e.x,2)+Math.pow(j-e.y,2));w>s||(w<c?(o=[{...m,x,y:j}],c=w):w===c&&o.push({...m,x,y:j}))}}if(!o.length)return null;if(o.length>1){const y=a.type==="source"?"target":"source";return o.find(g=>g.type===y)??o[0]}return o[0]}function _g(e,s,i,a,o,c=!1){var y,g,m;const d=a.get(e);if(!d)return null;const f=o==="strict"?(y=d.internals.handleBounds)==null?void 0:y[s]:[...((g=d.internals.handleBounds)==null?void 0:g.source)??[],...((m=d.internals.handleBounds)==null?void 0:m.target)??[]],p=(i?f==null?void 0:f.find(x=>x.id===i):f==null?void 0:f[0])??null;return p&&c?{...p,...ts(d,p,p.position,!0)}:p}function Mg(e,s){return e||(s!=null&&s.classList.contains("target")?"target":s!=null&&s.classList.contains("source")?"source":null)}function N4(e,s){let i=null;return s?i=!0:e&&!s&&(i=!1),i}const zg=()=>!0;function S4(e,{connectionMode:s,connectionRadius:i,handleId:a,nodeId:o,edgeUpdaterType:c,isTarget:d,domNode:f,nodeLookup:p,lib:y,autoPanOnConnect:g,flowId:m,panBy:x,cancelConnection:j,onConnectStart:w,onConnect:E,onConnectEnd:C,isValidConnection:b=zg,onReconnectEnd:M,updateConnection:S,getTransform:z,getFromHandle:A,autoPanSpeed:I,dragThreshold:O=1,handleDomNode:R}){const V=gg(e.target);let te=0,G;const{x:ne,y:Z}=un(e),P=Mg(c,R),W=f==null?void 0:f.getBoundingClientRect();let q=!1;if(!W||!P)return;const U=_g(o,P,a,p,s);if(!U)return;let F=un(e,W),D=!1,H=null,_=!1,L=null;function J(){if(!g||!W)return;const[ke,je]=pf(F,W,I);x({x:ke,y:je}),te=requestAnimationFrame(J)}const ee={...U,nodeId:o,type:P,position:U.position},oe=p.get(o);let he={inProgress:!0,isValid:null,from:ts(oe,ee,we.Left,!0),fromHandle:ee,fromPosition:ee.position,fromNode:oe,to:F,toHandle:null,toPosition:Em[ee.position],toNode:null,pointer:F};function Q(){q=!0,S(he),w==null||w(e,{nodeId:o,handleId:a,handleType:P})}O===0&&Q();function ce(ke){if(!q){const{x:$e,y:gt}=un(ke),wt=$e-ne,ut=gt-Z;if(!(wt*wt+ut*ut>O*O))return;Q()}if(!A()||!ee){xe(ke);return}const je=z();F=un(ke,W),G=k4(Cl(F,je,!1,[1,1]),i,p,ee),D||(J(),D=!0);const Ne=Pg(ke,{handle:G,connectionMode:s,fromNodeId:o,fromHandleId:a,fromType:d?"target":"source",isValidConnection:b,doc:V,lib:y,flowId:m,nodeLookup:p});L=Ne.handleDomNode,H=Ne.connection,_=N4(!!G,Ne.isValid);const Ce=p.get(o),_e=Ce?ts(Ce,ee,we.Left,!0):he.from,ze={...he,from:_e,isValid:_,to:Ne.toHandle&&_?Ks({x:Ne.toHandle.x,y:Ne.toHandle.y},je):F,toHandle:Ne.toHandle,toPosition:_&&Ne.toHandle?Ne.toHandle.position:Em[ee.position],toNode:Ne.toHandle?p.get(Ne.toHandle.nodeId):null,pointer:F};S(ze),he=ze}function xe(ke){if(!("touches"in ke&&ke.touches.length>0)){if(q){(G||L)&&H&&_&&(E==null||E(H));const{inProgress:je,...Ne}=he,Ce={...Ne,toPosition:he.toHandle?he.toPosition:null};C==null||C(ke,Ce),c&&(M==null||M(ke,Ce))}j(),cancelAnimationFrame(te),D=!1,_=!1,H=null,L=null,V.removeEventListener("mousemove",ce),V.removeEventListener("mouseup",xe),V.removeEventListener("touchmove",ce),V.removeEventListener("touchend",xe)}}V.addEventListener("mousemove",ce),V.addEventListener("mouseup",xe),V.addEventListener("touchmove",ce),V.addEventListener("touchend",xe)}function Pg(e,{handle:s,connectionMode:i,fromNodeId:a,fromHandleId:o,fromType:c,doc:d,lib:f,flowId:p,isValidConnection:y=zg,nodeLookup:g}){const m=c==="target",x=s?d.querySelector(`.${f}-flow__handle[data-id="${p}-${s==null?void 0:s.nodeId}-${s==null?void 0:s.id}-${s==null?void 0:s.type}"]`):null,{x:j,y:w}=un(e),E=d.elementFromPoint(j,w),C=E!=null&&E.classList.contains(`${f}-flow__handle`)?E:x,b={handleDomNode:C,isValid:!1,connection:null,toHandle:null};if(C){const M=Mg(void 0,C),S=C.getAttribute("data-nodeid"),z=C.getAttribute("data-handleid"),A=C.classList.contains("connectable"),I=C.classList.contains("connectableend");if(!S||!M)return b;const O={source:m?S:a,sourceHandle:m?z:o,target:m?a:S,targetHandle:m?o:z};b.connection=O;const V=A&&I&&(i===Ys.Strict?m&&M==="source"||!m&&M==="target":S!==a||z!==o);b.isValid=V&&y(O),b.toHandle=_g(S,M,z,g,i,!0)}return b}const Ld={onPointerDown:S4,isValid:Pg};function b4({domNode:e,panZoom:s,getTransform:i,getViewScale:a}){const o=$t(e);function c({translateExtent:f,width:p,height:y,zoomStep:g=1,pannable:m=!0,zoomable:x=!0,inversePan:j=!1}){const w=S=>{if(S.sourceEvent.type!=="wheel"||!s)return;const z=i(),A=S.sourceEvent.ctrlKey&&dl()?10:1,I=-S.sourceEvent.deltaY*(S.sourceEvent.deltaMode===1?.05:S.sourceEvent.deltaMode?1:.002)*g,O=z[2]*Math.pow(2,I*A);s.scaleTo(O)};let E=[0,0];const C=S=>{(S.sourceEvent.type==="mousedown"||S.sourceEvent.type==="touchstart")&&(E=[S.sourceEvent.clientX??S.sourceEvent.touches[0].clientX,S.sourceEvent.clientY??S.sourceEvent.touches[0].clientY])},b=S=>{const z=i();if(S.sourceEvent.type!=="mousemove"&&S.sourceEvent.type!=="touchmove"||!s)return;const A=[S.sourceEvent.clientX??S.sourceEvent.touches[0].clientX,S.sourceEvent.clientY??S.sourceEvent.touches[0].clientY],I=[A[0]-E[0],A[1]-E[1]];E=A;const O=a()*Math.max(z[2],Math.log(z[2]))*(j?-1:1),R={x:z[0]-I[0]*O,y:z[1]-I[1]*O},V=[[0,0],[p,y]];s.setViewportConstrained({x:R.x,y:R.y,zoom:z[2]},V,f)},M=sg().on("start",C).on("zoom",m?b:null).on("zoom.wheel",x?w:null);o.call(M,{})}function d(){o.on("zoom",null)}return{update:c,destroy:d,pointer:ln}}const Qa=e=>({x:e.x,y:e.y,zoom:e.k}),ld=({x:e,y:s,zoom:i})=>Ua.translate(e,s).scale(i),yr=(e,s)=>e.target.closest(`.${s}`),Rg=(e,s)=>s===2&&Array.isArray(e)&&e.includes(2),C4=e=>((e*=2)<=1?e*e*e:(e-=2)*e*e+2)/2,od=(e,s=0,i=C4,a=()=>{})=>{const o=typeof s=="number"&&s>0;return o||a(),o?e.transition().duration(s).ease(i).on("end",a):e},Tg=e=>{const s=e.ctrlKey&&dl()?10:1;return-e.deltaY*(e.deltaMode===1?.05:e.deltaMode?1:.002)*s};function E4({zoomPanValues:e,noWheelClassName:s,d3Selection:i,d3Zoom:a,panOnScrollMode:o,panOnScrollSpeed:c,zoomOnPinch:d,onPanZoomStart:f,onPanZoom:p,onPanZoomEnd:y}){return g=>{if(yr(g,s))return g.ctrlKey&&g.preventDefault(),!1;g.preventDefault(),g.stopImmediatePropagation();const m=i.property("__zoom").k||1;if(g.ctrlKey&&d){const C=ln(g),b=Tg(g),M=m*Math.pow(2,b);a.scaleTo(i,M,C,g);return}const x=g.deltaMode===1?20:1;let j=o===Ur.Vertical?0:g.deltaX*x,w=o===Ur.Horizontal?0:g.deltaY*x;!dl()&&g.shiftKey&&o!==Ur.Vertical&&(j=g.deltaY*x,w=0),a.translateBy(i,-(j/m)*c,-(w/m)*c,{internal:!0});const E=Qa(i.property("__zoom"));clearTimeout(e.panScrollTimeout),e.isPanScrolling?p==null||p(g,E):(e.isPanScrolling=!0,f==null||f(g,E)),e.panScrollTimeout=setTimeout(()=>{y==null||y(g,E),e.isPanScrolling=!1},150)}}function _4({noWheelClassName:e,preventScrolling:s,d3ZoomHandler:i}){return function(a,o){const c=a.type==="wheel",d=!s&&c&&!a.ctrlKey,f=yr(a,e);if(a.ctrlKey&&c&&f&&a.preventDefault(),d||f)return null;a.preventDefault(),i.call(this,a,o)}}function M4({zoomPanValues:e,onDraggingChange:s,onPanZoomStart:i}){return a=>{var c,d,f;if((c=a.sourceEvent)!=null&&c.internal)return;const o=Qa(a.transform);e.mouseButton=((d=a.sourceEvent)==null?void 0:d.button)||0,e.isZoomingOrPanning=!0,e.prevViewport=o,((f=a.sourceEvent)==null?void 0:f.type)==="mousedown"&&s(!0),i&&(i==null||i(a.sourceEvent,o))}}function z4({zoomPanValues:e,panOnDrag:s,onPaneContextMenu:i,onTransformChange:a,onPanZoom:o}){return c=>{var d,f;e.usedRightMouseButton=!!(i&&Rg(s,e.mouseButton??0)),(d=c.sourceEvent)!=null&&d.sync||a([c.transform.x,c.transform.y,c.transform.k]),o&&!((f=c.sourceEvent)!=null&&f.internal)&&(o==null||o(c.sourceEvent,Qa(c.transform)))}}function P4({zoomPanValues:e,panOnDrag:s,panOnScroll:i,onDraggingChange:a,onPanZoomEnd:o,onPaneContextMenu:c}){return d=>{var f;if(!((f=d.sourceEvent)!=null&&f.internal)&&(e.isZoomingOrPanning=!1,c&&Rg(s,e.mouseButton??0)&&!e.usedRightMouseButton&&d.sourceEvent&&c(d.sourceEvent),e.usedRightMouseButton=!1,a(!1),o)){const p=Qa(d.transform);e.prevViewport=p,clearTimeout(e.timerId),e.timerId=setTimeout(()=>{o==null||o(d.sourceEvent,p)},i?150:0)}}}function R4({panActivationKeyPressed:e,zoomActivationKeyPressed:s,zoomOnScroll:i,zoomOnPinch:a,panOnDrag:o,panOnScroll:c,zoomOnDoubleClick:d,userSelectionActive:f,noWheelClassName:p,noPanClassName:y,lib:g,connectionInProgress:m}){return x=>{var b;const j=s||i,w=a&&x.ctrlKey,E=x.type==="wheel";if(x.button===1&&x.type==="mousedown"&&(yr(x,`${g}-flow__node`)||yr(x,`${g}-flow__edge`)||yr(x,`${g}-flow__selection`)||yr(x,`${g}-flow__nodesselection`)))return!0;if(!o&&!j&&!c&&!d&&!a||f||m&&!E||yr(x,p)&&E||yr(x,y)&&(!E||c&&E&&!s)||!a&&x.ctrlKey&&E)return!1;if(!a&&x.type==="touchstart"&&((b=x.touches)==null?void 0:b.length)>1)return x.preventDefault(),!1;if(!j&&!c&&!w&&E||!o&&(x.type==="mousedown"||x.type==="touchstart")||Array.isArray(o)&&!o.includes(x.button)&&x.type==="mousedown")return!1;const C=Array.isArray(o)&&o.includes(x.button)||!x.button||x.button<=1;return(!x.ctrlKey||E||e)&&C}}function T4({domNode:e,minZoom:s,maxZoom:i,translateExtent:a,viewport:o,onPanZoom:c,onPanZoomStart:d,onPanZoomEnd:f,onDraggingChange:p}){const y={isZoomingOrPanning:!1,usedRightMouseButton:!1,prevViewport:{},mouseButton:0,timerId:void 0,panScrollTimeout:void 0,isPanScrolling:!1},g=e.getBoundingClientRect();let m=[[0,0],[g.width,g.height]];const x=typeof ResizeObserver<"u"?new ResizeObserver(Z=>{const P=Z[0];P&&(m=[[0,0],[P.contentRect.width,P.contentRect.height]])}):null;x==null||x.observe(e);const j=sg().extent(()=>m).scaleExtent([s,i]).translateExtent(a),w=$t(e).call(j);z({x:o.x,y:o.y,zoom:Qs(o.zoom,s,i)},[[0,0],[g.width,g.height]],a);const E=w.on("wheel.zoom"),C=w.on("dblclick.zoom");j.wheelDelta(Tg);async function b(Z,P){return w?new Promise(W=>{j==null||j.interpolate((P==null?void 0:P.interpolate)==="linear"?el:aa).transform(od(w,P==null?void 0:P.duration,P==null?void 0:P.ease,()=>W(!0)),Z)}):!1}function M({noWheelClassName:Z,noPanClassName:P,onPaneContextMenu:W,userSelectionActive:q,panOnScroll:U,panOnDrag:F,panOnScrollMode:D,panOnScrollSpeed:H,preventScrolling:_,zoomOnPinch:L,zoomOnScroll:J,zoomOnDoubleClick:ee,panActivationKeyPressed:oe=!1,zoomActivationKeyPressed:de,lib:he,onTransformChange:Q,connectionInProgress:ce,paneClickDistance:xe,selectionOnDrag:ke}){q&&!y.isZoomingOrPanning&&S();const je=U&&!de&&!q;j.clickDistance(ke?1/0:!cn(xe)||xe<0?0:xe);const Ne=je?E4({zoomPanValues:y,noWheelClassName:Z,d3Selection:w,d3Zoom:j,panOnScrollMode:D,panOnScrollSpeed:H,zoomOnPinch:L,onPanZoomStart:d,onPanZoom:c,onPanZoomEnd:f}):_4({noWheelClassName:Z,preventScrolling:_,d3ZoomHandler:E});w.on("wheel.zoom",Ne,{passive:!1});const Ce=M4({zoomPanValues:y,onDraggingChange:p,onPanZoomStart:d});j.on("start",Ce);const _e=z4({zoomPanValues:y,panOnDrag:F,onPaneContextMenu:!!W,onPanZoom:c,onTransformChange:Q});j.on("zoom",_e);const ze=P4({zoomPanValues:y,panOnDrag:F,panOnScroll:U,onPaneContextMenu:W,onPanZoomEnd:f,onDraggingChange:p});j.on("end",ze);const $e=R4({panActivationKeyPressed:oe,zoomActivationKeyPressed:de,panOnDrag:F,zoomOnScroll:J,panOnScroll:U,zoomOnDoubleClick:ee,zoomOnPinch:L,userSelectionActive:q,noPanClassName:P,noWheelClassName:Z,lib:he,connectionInProgress:ce});j.filter($e),ee?w.on("dblclick.zoom",C):w.on("dblclick.zoom",null)}function S(){j.on("zoom",null)}async function z(Z,P,W){const q=ld(Z),U=j==null?void 0:j.constrain()(q,P,W);return U&&await b(U),U}async function A(Z,P){const W=ld(Z);return await b(W,P),W}function I(Z){if(w){const P=ld(Z),W=w.property("__zoom");(W.k!==Z.zoom||W.x!==Z.x||W.y!==Z.y)&&(j==null||j.transform(w,P,null,{sync:!0}))}}function O(){const Z=w?rg(w.node()):{x:0,y:0,k:1};return{x:Z.x,y:Z.y,zoom:Z.k}}async function R(Z,P){return w?new Promise(W=>{j==null||j.interpolate((P==null?void 0:P.interpolate)==="linear"?el:aa).scaleTo(od(w,P==null?void 0:P.duration,P==null?void 0:P.ease,()=>W(!0)),Z)}):!1}async function V(Z,P){return w?new Promise(W=>{j==null||j.interpolate((P==null?void 0:P.interpolate)==="linear"?el:aa).scaleBy(od(w,P==null?void 0:P.duration,P==null?void 0:P.ease,()=>W(!0)),Z)}):!1}function te(Z){j==null||j.scaleExtent(Z)}function G(Z){j==null||j.translateExtent(Z)}function ne(Z){const P=!cn(Z)||Z<0?0:Z;j==null||j.clickDistance(P)}return{update:M,destroy:S,setViewport:A,setViewportConstrained:z,getViewport:O,scaleTo:R,scaleBy:V,setScaleExtent:te,setTranslateExtent:G,syncViewport:I,setClickDistance:ne}}var Gs;(function(e){e.Line="line",e.Handle="handle"})(Gs||(Gs={}));function L4({width:e,prevWidth:s,height:i,prevHeight:a,affectsX:o,affectsY:c}){const d=e-s,f=i-a,p=[d>0?1:d<0?-1:0,f>0?1:f<0?-1:0];return d&&o&&(p[0]=p[0]*-1),f&&c&&(p[1]=p[1]*-1),p}function Hm(e){const s=e.includes("right")||e.includes("left"),i=e.includes("bottom")||e.includes("top"),a=e.includes("left"),o=e.includes("top");return{isHorizontal:s,isVertical:i,affectsX:a,affectsY:o}}function xr(e,s){return Math.max(0,s-e)}function gr(e,s){return Math.max(0,e-s)}function ea(e,s,i){return Math.max(0,s-e,e-i)}function Om(e,s){return e?!s:s}function A4(e,s,i,a,o,c,d,f){let{affectsX:p,affectsY:y}=s;const{isHorizontal:g,isVertical:m}=s,x=g&&m,{xSnapped:j,ySnapped:w}=i,{minWidth:E,maxWidth:C,minHeight:b,maxHeight:M}=a,{x:S,y:z,width:A,height:I,aspectRatio:O}=e;let R=Math.floor(g?j-e.pointerX:0),V=Math.floor(m?w-e.pointerY:0);const te=A+(p?-R:R),G=I+(y?-V:V),ne=-c[0]*A,Z=-c[1]*I;let P=ea(te,E,C),W=ea(G,b,M);if(d){let F=0,D=0;p&&R<0?F=xr(S+R+ne,d[0][0]):!p&&R>0&&(F=gr(S+te+ne,d[1][0])),y&&V<0?D=xr(z+V+Z,d[0][1]):!y&&V>0&&(D=gr(z+G+Z,d[1][1])),P=Math.max(P,F),W=Math.max(W,D)}if(f){let F=0,D=0;p&&R>0?F=gr(S+R,f[0][0]):!p&&R<0&&(F=xr(S+te,f[1][0])),y&&V>0?D=gr(z+V,f[0][1]):!y&&V<0&&(D=xr(z+G,f[1][1])),P=Math.max(P,F),W=Math.max(W,D)}if(o){if(g){const F=ea(te/O,b,M)*O;if(P=Math.max(P,F),d){let D=0;!p&&!y||p&&!y&&x?D=gr(z+Z+te/O,d[1][1])*O:D=xr(z+Z+(p?R:-R)/O,d[0][1])*O,P=Math.max(P,D)}if(f){let D=0;!p&&!y||p&&!y&&x?D=xr(z+te/O,f[1][1])*O:D=gr(z+(p?R:-R)/O,f[0][1])*O,P=Math.max(P,D)}}if(m){const F=ea(G*O,E,C)/O;if(W=Math.max(W,F),d){let D=0;!p&&!y||y&&!p&&x?D=gr(S+G*O+ne,d[1][0])/O:D=xr(S+(y?V:-V)*O+ne,d[0][0])/O,W=Math.max(W,D)}if(f){let D=0;!p&&!y||y&&!p&&x?D=xr(S+G*O,f[1][0])/O:D=gr(S+(y?V:-V)*O,f[0][0])/O,W=Math.max(W,D)}}}V=V+(V<0?W:-W),R=R+(R<0?P:-P),o&&(x?te>G*O?V=(Om(p,y)?-R:R)/O:R=(Om(p,y)?-V:V)*O:g?(V=R/O,y=p):(R=V*O,p=y));const q=p?S+R:S,U=y?z+V:z;return{width:A+(p?-R:R),height:I+(y?-V:V),x:c[0]*R*(p?-1:1)+q,y:c[1]*V*(y?-1:1)+U}}const Lg={width:0,height:0,x:0,y:0},I4={...Lg,pointerX:0,pointerY:0,aspectRatio:1};function $4(e,s,i){const a=s.position.x+e.position.x,o=s.position.y+e.position.y,c=e.measured.width??0,d=e.measured.height??0,f=i[0]*c,p=i[1]*d;return[[a-f,o-p],[a+c-f,o+d-p]]}function D4({domNode:e,nodeId:s,getStoreItems:i,onChange:a,onEnd:o}){const c=$t(e);let d={controlDirection:Hm("bottom-right"),boundaries:{minWidth:0,minHeight:0,maxWidth:Number.MAX_VALUE,maxHeight:Number.MAX_VALUE},resizeDirection:void 0,keepAspectRatio:!1};function f({controlPosition:y,boundaries:g,keepAspectRatio:m,resizeDirection:x,onResizeStart:j,onResize:w,onResizeEnd:E,shouldResize:C}){let b={...Lg},M={...I4};d={boundaries:g,resizeDirection:x,keepAspectRatio:m,controlDirection:Hm(y)};let S,z=null,A=[],I,O,R;const V=Vx().on("start",te=>{const{nodeLookup:G,transform:ne,snapGrid:Z,snapToGrid:P,nodeOrigin:W,paneDomNode:q}=i();if(S=G.get(s),!S)return;z=(q==null?void 0:q.getBoundingClientRect())??null;const{xSnapped:U,ySnapped:F}=tl(te.sourceEvent,{transform:ne,snapGrid:Z,snapToGrid:P,containerBounds:z});b={width:S.measured.width??0,height:S.measured.height??0,x:S.position.x??0,y:S.position.y??0},M={...b,pointerX:U,pointerY:F,aspectRatio:b.width/b.height},I=void 0,O=es(S.extent)?S.extent:void 0,S.parentId&&(S.extent==="parent"||S.expandParent)&&(I=G.get(S.parentId)),I&&S.extent==="parent"&&(O=[[0,0],[I.measured.width,I.measured.height]]),A=[],R=void 0;for(const[D,H]of G)if(H.parentId===s&&(A.push({id:D,position:{...H.position},extent:H.extent}),H.extent==="parent"||H.expandParent)){const _=$4(H,S,H.origin??W);R?R=[[Math.min(_[0][0],R[0][0]),Math.min(_[0][1],R[0][1])],[Math.max(_[1][0],R[1][0]),Math.max(_[1][1],R[1][1])]]:R=_}j==null||j(te,{...b})}).on("drag",te=>{const{transform:G,snapGrid:ne,snapToGrid:Z,nodeOrigin:P}=i(),W=tl(te.sourceEvent,{transform:G,snapGrid:ne,snapToGrid:Z,containerBounds:z}),q=[];if(!S)return;const{x:U,y:F,width:D,height:H}=b,_={},L=S.origin??P,{width:J,height:ee,x:oe,y:de}=A4(M,d.controlDirection,W,d.boundaries,d.keepAspectRatio,L,O,R),he=J!==D,Q=ee!==H,ce=oe!==U&&he,xe=de!==F&&Q;if(!ce&&!xe&&!he&&!Q)return;const ke={prevValues:{...b},startX:M.x,startY:M.y,childNodes:A.map(_e=>({..._e,position:{..._e.position}}))};if((ce||xe||L[0]===1||L[1]===1)&&(_.x=ce?oe:b.x,_.y=xe?de:b.y,b.x=_.x,b.y=_.y,A.length>0)){const _e=oe-U,ze=de-F;for(const $e of A)$e.position={x:$e.position.x-_e+L[0]*(J-D),y:$e.position.y-ze+L[1]*(ee-H)},q.push($e)}if((he||Q)&&(_.width=he&&(!d.resizeDirection||d.resizeDirection==="horizontal")?J:b.width,_.height=Q&&(!d.resizeDirection||d.resizeDirection==="vertical")?ee:b.height,b.width=_.width,b.height=_.height),I&&S.expandParent){const _e=L[0]*(_.width??0);_.x&&_.x<_e&&(b.x=_e,M.x=M.x-(_.x-_e));const ze=L[1]*(_.height??0);_.y&&_.y<ze&&(b.y=ze,M.y=M.y-(_.y-ze))}const je=L4({width:b.width,prevWidth:D,height:b.height,prevHeight:H,affectsX:d.controlDirection.affectsX,affectsY:d.controlDirection.affectsY}),Ne={...b,direction:je};if((C==null?void 0:C(te,Ne))===!1){b=ke.prevValues,M.x=ke.startX,M.y=ke.startY,A.forEach((_e,ze)=>{_e.position=ke.childNodes[ze].position});return}w==null||w(te,Ne),a(_,q)}).on("end",te=>{E==null||E(te,{...b}),o==null||o({...b})});c.call(V)}function p(){c.on(".drag",null)}return{update:f,destroy:p}}var ad={exports:{}},cd={},ud={exports:{}},dd={};/**
 * @license React
 * use-sync-external-store-shim.production.js
 *
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */var Bm;function F4(){if(Bm)return dd;Bm=1;var e=pl();function s(m,x){return m===x&&(m!==0||1/m===1/x)||m!==m&&x!==x}var i=typeof Object.is=="function"?Object.is:s,a=e.useState,o=e.useEffect,c=e.useLayoutEffect,d=e.useDebugValue;function f(m,x){var j=x(),w=a({inst:{value:j,getSnapshot:x}}),E=w[0].inst,C=w[1];return c(function(){E.value=j,E.getSnapshot=x,p(E)&&C({inst:E})},[m,j,x]),o(function(){return p(E)&&C({inst:E}),m(function(){p(E)&&C({inst:E})})},[m]),d(j),j}function p(m){var x=m.getSnapshot;m=m.value;try{var j=x();return!i(m,j)}catch{return!0}}function y(m,x){return x()}var g=typeof window>"u"||typeof window.document>"u"||typeof window.document.createElement>"u"?y:f;return dd.useSyncExternalStore=e.useSyncExternalStore!==void 0?e.useSyncExternalStore:g,dd}var Vm;function H4(){return Vm||(Vm=1,ud.exports=F4()),ud.exports}/**
 * @license React
 * use-sync-external-store-shim/with-selector.production.js
 *
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */var Wm;function O4(){if(Wm)return cd;Wm=1;var e=pl(),s=H4();function i(y,g){return y===g&&(y!==0||1/y===1/g)||y!==y&&g!==g}var a=typeof Object.is=="function"?Object.is:i,o=s.useSyncExternalStore,c=e.useRef,d=e.useEffect,f=e.useMemo,p=e.useDebugValue;return cd.useSyncExternalStoreWithSelector=function(y,g,m,x,j){var w=c(null);if(w.current===null){var E={hasValue:!1,value:null};w.current=E}else E=w.current;w=f(function(){function b(I){if(!M){if(M=!0,S=I,I=x(I),j!==void 0&&E.hasValue){var O=E.value;if(j(O,I))return z=O}return z=I}if(O=z,a(S,I))return O;var R=x(I);return j!==void 0&&j(O,R)?(S=I,O):(S=I,z=R)}var M=!1,S,z,A=m===void 0?null:m;return[function(){return b(g())},A===null?void 0:function(){return b(A())}]},[g,m,x,j]);var C=o(y,w[0],w[1]);return d(function(){E.hasValue=!0,E.value=C},[C]),p(C),C},cd}var qm;function B4(){return qm||(qm=1,ad.exports=O4()),ad.exports}var V4=B4();const W4=b0(V4),q4={},Um=e=>{let s;const i=new Set,a=(g,m)=>{const x=typeof g=="function"?g(s):g;if(!Object.is(x,s)){const j=s;s=m??(typeof x!="object"||x===null)?x:Object.assign({},s,x),i.forEach(w=>w(s,j))}},o=()=>s,p={setState:a,getState:o,getInitialState:()=>y,subscribe:g=>(i.add(g),()=>i.delete(g)),destroy:()=>{(q4?"production":void 0)!=="production"&&console.warn("[DEPRECATED] The `destroy` method will be unsupported in a future version. Instead use unsubscribe function returned by subscribe. Everything will be garbage-collected if store is garbage-collected."),i.clear()}},y=s=e(a,o,p);return p},U4=e=>e?Um(e):Um,{useDebugValue:X4}=lv,{useSyncExternalStoreWithSelector:Y4}=W4,Q4=e=>e;function Ag(e,s=Q4,i){const a=Y4(e.subscribe,e.getState,e.getServerState||e.getInitialState,s,i);return X4(a),a}const Xm=(e,s)=>{const i=U4(e),a=(o,c=s)=>Ag(i,o,c);return Object.assign(a,i),a},K4=(e,s)=>e?Xm(e,s):Xm;function Qe(e,s){if(Object.is(e,s))return!0;if(typeof e!="object"||e===null||typeof s!="object"||s===null)return!1;if(e instanceof Map&&s instanceof Map){if(e.size!==s.size)return!1;for(const[a,o]of e)if(!Object.is(o,s.get(a)))return!1;return!0}if(e instanceof Set&&s instanceof Set){if(e.size!==s.size)return!1;for(const a of e)if(!s.has(a))return!1;return!0}const i=Object.keys(e);if(i.length!==Object.keys(s).length)return!1;for(const a of i)if(!Object.prototype.hasOwnProperty.call(s,a)||!Object.is(e[a],s[a]))return!1;return!0}const Ka=k.createContext(null),G4=Ka.Provider,Ig=hn.error001("react");function Te(e,s){const i=k.useContext(Ka);if(i===null)throw new Error(Ig);return Ag(i,e,s)}function Ve(){const e=k.useContext(Ka);if(e===null)throw new Error(Ig);return k.useMemo(()=>({getState:e.getState,setState:e.setState,subscribe:e.subscribe}),[e])}const Ym={display:"none"},Z4={position:"absolute",width:1,height:1,margin:-1,border:0,padding:0,overflow:"hidden",clip:"rect(0px, 0px, 0px, 0px)",clipPath:"inset(100%)"},$g="react-flow__node-desc",Dg="react-flow__edge-desc",J4="react-flow__aria-live",eb=e=>e.ariaLiveMessage,tb=e=>e.ariaLabelConfig;function nb({rfId:e}){const s=Te(eb);return n.jsx("div",{id:`${J4}-${e}`,"aria-live":"assertive","aria-atomic":"true",style:Z4,children:s})}function rb({rfId:e,disableKeyboardA11y:s}){const i=Te(tb);return n.jsxs(n.Fragment,{children:[n.jsx("div",{id:`${$g}-${e}`,style:Ym,children:s?i["node.a11yDescription.default"]:i["node.a11yDescription.keyboardDisabled"]}),n.jsx("div",{id:`${Dg}-${e}`,style:Ym,children:i["edge.a11yDescription.default"]}),!s&&n.jsx(nb,{rfId:e})]})}const Zs=k.forwardRef(({position:e="top-left",children:s,className:i,style:a,...o},c)=>{const d=`${e}`.split("-");return n.jsx("div",{className:et(["react-flow__panel",i,...d]),style:a,ref:c,...o,children:s})});Zs.displayName="Panel";const Qm="https://reactflow.dev?utm_source=attribution";function sb({proOptions:e,position:s="bottom-right"}){return k.useEffect(()=>{},[]),e!=null&&e.hideAttribution?null:n.jsx(Zs,{position:s,className:"react-flow__attribution","data-message":`Please only hide this attribution when you are subscribed to React Flow Pro: ${Qm}`,children:n.jsx("a",{href:Qm,target:"_blank",rel:"noopener noreferrer","aria-label":"React Flow attribution",children:"React Flow"})})}const ib=e=>{const s=[],i=[];for(const[,a]of e.nodeLookup)a.selected&&s.push(a.internals.userNode);for(const[,a]of e.edgeLookup)a.selected&&i.push(a);return{selectedNodes:s,selectedEdges:i}},ta=e=>e.id;function lb(e,s){return Qe(e.selectedNodes.map(ta),s.selectedNodes.map(ta))&&Qe(e.selectedEdges.map(ta),s.selectedEdges.map(ta))}function ob({onSelectionChange:e}){const s=Ve(),{selectedNodes:i,selectedEdges:a}=Te(ib,lb);return k.useEffect(()=>{const o={nodes:i,edges:a};e==null||e(o),s.getState().onSelectionChangeHandlers.forEach(c=>c(o))},[i,a,e]),null}const ab=e=>!!e.onSelectionChangeHandlers;function cb({onSelectionChange:e}){const s=Te(ab);return e||s?n.jsx(ob,{onSelectionChange:e}):null}const Fg=[0,0],ub={x:0,y:0,zoom:1},db=["nodes","edges","defaultNodes","defaultEdges","onConnect","onConnectStart","onConnectEnd","onClickConnectStart","onClickConnectEnd","nodesDraggable","autoPanOnNodeFocus","nodesConnectable","nodesFocusable","edgesFocusable","edgesReconnectable","elevateNodesOnSelect","elevateEdgesOnSelect","minZoom","maxZoom","nodeExtent","onNodesChange","onEdgesChange","elementsSelectable","connectionMode","snapGrid","snapToGrid","translateExtent","connectOnClick","defaultEdgeOptions","fitView","fitViewOptions","onNodesDelete","onEdgesDelete","onDelete","onNodeDrag","onNodeDragStart","onNodeDragStop","onSelectionDrag","onSelectionDragStart","onSelectionDragStop","onMoveStart","onMove","onMoveEnd","noPanClassName","nodeOrigin","autoPanOnConnect","autoPanOnNodeDrag","onError","connectionRadius","isValidConnection","selectNodesOnDrag","nodeDragThreshold","connectionDragThreshold","onBeforeDelete","debug","autoPanSpeed","ariaLabelConfig","zIndexMode"],Km=[...db,"rfId"],fb=e=>({setNodes:e.setNodes,setEdges:e.setEdges,setMinZoom:e.setMinZoom,setMaxZoom:e.setMaxZoom,setTranslateExtent:e.setTranslateExtent,setNodeExtent:e.setNodeExtent,reset:e.reset,setDefaultNodesAndEdges:e.setDefaultNodesAndEdges}),Gm={translateExtent:al,nodeOrigin:Fg,minZoom:.5,maxZoom:2,elementsSelectable:!0,noPanClassName:"nopan",rfId:"1"};function hb(e){const{setNodes:s,setEdges:i,setMinZoom:a,setMaxZoom:o,setTranslateExtent:c,setNodeExtent:d,reset:f,setDefaultNodesAndEdges:p}=Te(fb,Qe),y=Ve();k.useEffect(()=>(p(e.defaultNodes,e.defaultEdges),()=>{g.current=Gm,f()}),[]);const g=k.useRef(Gm);return k.useEffect(()=>{for(const m of Km){const x=e[m],j=g.current[m];x!==j&&(typeof e[m]>"u"||(m==="nodes"?s(x):m==="edges"?i(x):m==="minZoom"?a(x):m==="maxZoom"?o(x):m==="translateExtent"?c(x):m==="nodeExtent"?d(x):m==="ariaLabelConfig"?y.setState({ariaLabelConfig:GS(x)}):m==="fitView"?y.setState({fitViewQueued:x}):m==="fitViewOptions"?y.setState({fitViewOptions:x}):y.setState({[m]:x})))}g.current=e},Km.map(m=>e[m])),null}function Zm(){return typeof window>"u"||!window.matchMedia?null:window.matchMedia("(prefers-color-scheme: dark)")}function pb(e){var a;const[s,i]=k.useState(e==="system"?null:e);return k.useEffect(()=>{if(e!=="system"){i(e);return}const o=Zm(),c=()=>i(o!=null&&o.matches?"dark":"light");return c(),o==null||o.addEventListener("change",c),()=>{o==null||o.removeEventListener("change",c)}},[e]),s!==null?s:(a=Zm())!=null&&a.matches?"dark":"light"}const Jm=typeof document<"u"?document:null;function fl(e=null,s={target:Jm,actInsideInputWithModifier:!0}){const[i,a]=k.useState(!1),o=k.useRef(!1),c=k.useRef(new Set([])),[d,f]=k.useMemo(()=>{if(e!==null){const y=(Array.isArray(e)?e:[e]).filter(m=>typeof m=="string").map(m=>m.replace(/\+/g,`
`).replace(`

`,`
+`).split(`
`)),g=y.reduce((m,x)=>m.concat(...x),[]);return[y,g]}return[[],[]]},[e]);return k.useEffect(()=>{const p=(s==null?void 0:s.target)??Jm,y=(s==null?void 0:s.actInsideInputWithModifier)??!0;if(e!==null){const g=j=>{var C,b;if(o.current=j.ctrlKey||j.metaKey||j.shiftKey||j.altKey,(!o.current||o.current&&!y)&&yg(j))return!1;const E=t0(j.code,f);if(c.current.add(j[E]),e0(d,c.current,!1)){const M=((b=(C=j.composedPath)==null?void 0:C.call(j))==null?void 0:b[0])||j.target,S=(M==null?void 0:M.nodeName)==="BUTTON"||(M==null?void 0:M.nodeName)==="A";s.preventDefault!==!1&&(o.current||!S)&&j.preventDefault(),a(!0)}},m=j=>{const w=t0(j.code,f);e0(d,c.current,!0)?(a(!1),c.current.clear()):c.current.delete(j[w]),j.key==="Meta"&&c.current.clear(),o.current=!1},x=()=>{c.current.clear(),a(!1)};return p==null||p.addEventListener("keydown",g),p==null||p.addEventListener("keyup",m),window.addEventListener("blur",x),window.addEventListener("contextmenu",x),()=>{p==null||p.removeEventListener("keydown",g),p==null||p.removeEventListener("keyup",m),window.removeEventListener("blur",x),window.removeEventListener("contextmenu",x)}}},[e,a]),i}function e0(e,s,i){return e.filter(a=>i||a.length===s.size).some(a=>a.every(o=>s.has(o)))}function t0(e,s){return s.includes(e)?"code":"key"}const mb=()=>{const e=Ve();return k.useMemo(()=>({zoomIn:async s=>{const{panZoom:i}=e.getState();return i?i.scaleBy(1.2,s):!1},zoomOut:async s=>{const{panZoom:i}=e.getState();return i?i.scaleBy(1/1.2,s):!1},zoomTo:async(s,i)=>{const{panZoom:a}=e.getState();return a?a.scaleTo(s,i):!1},getZoom:()=>e.getState().transform[2],setViewport:async(s,i)=>{const{transform:[a,o,c],panZoom:d}=e.getState();return d?(await d.setViewport({x:s.x??a,y:s.y??o,zoom:s.zoom??c},i),!0):!1},getViewport:()=>{const[s,i,a]=e.getState().transform;return{x:s,y:i,zoom:a}},setCenter:async(s,i,a)=>e.getState().setCenter(s,i,a),fitBounds:async(s,i)=>{const{width:a,height:o,minZoom:c,maxZoom:d,panZoom:f}=e.getState(),p=mf(s,a,o,c,d,(i==null?void 0:i.padding)??.1);return f?(await f.setViewport(p,{duration:i==null?void 0:i.duration,ease:i==null?void 0:i.ease,interpolate:i==null?void 0:i.interpolate}),!0):!1},screenToFlowPosition:(s,i={})=>{const{transform:a,snapGrid:o,snapToGrid:c,domNode:d}=e.getState();if(!d)return s;const{x:f,y:p}=d.getBoundingClientRect(),y={x:s.x-f,y:s.y-p},g=i.snapGrid??o,m=i.snapToGrid??c;return Cl(y,a,m,g)},flowToScreenPosition:s=>{const{transform:i,domNode:a}=e.getState();if(!a)return s;const{x:o,y:c}=a.getBoundingClientRect(),d=Ks(s,i);return{x:d.x+o,y:d.y+c}}}),[])};function Hg(e,s){const i=[],a=new Map,o=[];for(const c of e)if(c.type==="add"){o.push(c);continue}else if(c.type==="remove"||c.type==="replace")a.set(c.id,[c]);else{const d=a.get(c.id);d?d.push(c):a.set(c.id,[c])}for(const c of s){const d=a.get(c.id);if(!d){i.push(c);continue}if(d[0].type==="remove")continue;if(d[0].type==="replace"){i.push({...d[0].item});continue}const f={...c};for(const p of d)xb(p,f);i.push(f)}return o.length&&o.forEach(c=>{c.index!==void 0?i.splice(c.index,0,{...c.item}):i.push({...c.item})}),i}function xb(e,s){switch(e.type){case"select":{s.selected=e.selected;break}case"position":{typeof e.position<"u"&&(s.position=e.position),typeof e.dragging<"u"&&(s.dragging=e.dragging);break}case"dimensions":{typeof e.dimensions<"u"&&(s.measured={...e.dimensions},e.setAttributes&&((e.setAttributes===!0||e.setAttributes==="width")&&(s.width=e.dimensions.width),(e.setAttributes===!0||e.setAttributes==="height")&&(s.height=e.dimensions.height))),typeof e.resizing=="boolean"&&(s.resizing=e.resizing);break}}}function Og(e,s){return Hg(e,s)}function Bg(e,s){return Hg(e,s)}function Or(e,s){return{id:e,type:"select",selected:s}}function Ls(e,s=new Set,i=!1){const a=[];for(const[o,c]of e){const d=s.has(o);!(c.selected===void 0&&!d)&&c.selected!==d&&(i&&(c.selected=d),a.push(Or(c.id,d)))}return a}function n0({items:e=[],lookup:s}){var o;const i=[],a=new Map(e.map(c=>[c.id,c]));for(const[c,d]of e.entries()){const f=s.get(d.id),p=((o=f==null?void 0:f.internals)==null?void 0:o.userNode)??f;p!==void 0&&p!==d&&i.push({id:d.id,item:d,type:"replace"}),p===void 0&&i.push({item:d,type:"add",index:c})}for(const[c]of s)a.get(c)===void 0&&i.push({id:c,type:"remove"});return i}function r0(e){return{id:e.id,type:"remove"}}const gb=hg();function Vg(e,s,i={}){return r4(e,s,{...i,onError:i.onError??gb})}const s0=e=>BS(e),yb=e=>ag(e);function Wg(e){return k.forwardRef(e)}const qg=typeof window<"u"?k.useLayoutEffect:k.useEffect;function i0(e){const[s,i]=k.useState(BigInt(0)),[a]=k.useState(()=>vb(()=>i(o=>o+BigInt(1))));return qg(()=>{const o=a.get();o.length&&(e(o),a.reset())},[s]),a}function vb(e){let s=[];return{get:()=>s,reset:()=>{s=[]},push:i=>{s.push(i),e()}}}const Ug=k.createContext(null);function jb({children:e}){const s=Ve(),i=k.useCallback(f=>{const{nodes:p=[],setNodes:y,hasDefaultNodes:g,onNodesChange:m,nodeLookup:x,fitViewQueued:j,onNodesChangeMiddlewareMap:w}=s.getState();let E=p;for(const b of f)E=typeof b=="function"?b(E):b;let C=n0({items:E,lookup:x});for(const b of w.values())C=b(C);g&&y(E),C.length>0?m==null||m(C):j&&window.requestAnimationFrame(()=>{const{fitViewQueued:b,nodes:M,setNodes:S}=s.getState();b&&S(M)})},[]),a=i0(i),o=k.useCallback(f=>{const{edges:p=[],setEdges:y,hasDefaultEdges:g,onEdgesChange:m,edgeLookup:x}=s.getState();let j=p;for(const w of f)j=typeof w=="function"?w(j):w;g?y(j):m&&m(n0({items:j,lookup:x}))},[]),c=i0(o),d=k.useMemo(()=>({nodeQueue:a,edgeQueue:c}),[]);return n.jsx(Ug.Provider,{value:d,children:e})}function wb(){const e=k.useContext(Ug);if(!e)throw new Error("useBatchContext must be used within a BatchProvider");return e}const kb=e=>!!e.panZoom;function Ga(){const e=mb(),s=Ve(),i=wb(),a=Te(kb),o=k.useMemo(()=>{const c=m=>s.getState().nodeLookup.get(m),d=m=>{i.nodeQueue.push(m)},f=m=>{i.edgeQueue.push(m)},p=m=>{var b,M;const{nodeLookup:x,nodeOrigin:j}=s.getState(),w=s0(m)?m:x.get(m.id),E=w.parentId?mg(w.position,w.measured,w.parentId,x,j):w.position,C={...w,position:E,width:((b=w.measured)==null?void 0:b.width)??w.width,height:((M=w.measured)==null?void 0:M.height)??w.height};return ul(C)},y=(m,x,j={replace:!1})=>{d(w=>w.map(E=>{if(E.id===m){const C=typeof x=="function"?x(E):x;return j.replace&&s0(C)?C:{...E,...C}}return E}))},g=(m,x,j={replace:!1})=>{f(w=>w.map(E=>{if(E.id===m){const C=typeof x=="function"?x(E):x;return j.replace&&yb(C)?C:{...E,...C}}return E}))};return{getNodes:()=>s.getState().nodes.map(m=>({...m})),getNode:m=>{var x;return(x=c(m))==null?void 0:x.internals.userNode},getInternalNode:c,getEdges:()=>{const{edges:m=[]}=s.getState();return m.map(x=>({...x}))},getEdge:m=>s.getState().edgeLookup.get(m),setNodes:d,setEdges:f,addNodes:m=>{const x=Array.isArray(m)?m:[m];i.nodeQueue.push(j=>[...j,...x])},addEdges:m=>{const x=Array.isArray(m)?m:[m];i.edgeQueue.push(j=>[...j,...x])},toObject:()=>{const{nodes:m=[],edges:x=[],transform:j}=s.getState(),[w,E,C]=j;return{nodes:m.map(b=>({...b})),edges:x.map(b=>({...b})),viewport:{x:w,y:E,zoom:C}}},deleteElements:async({nodes:m=[],edges:x=[]})=>{const{nodes:j,edges:w,onNodesDelete:E,onEdgesDelete:C,triggerNodeChanges:b,triggerEdgeChanges:M,onDelete:S,onBeforeDelete:z}=s.getState(),{nodes:A,edges:I}=await XS({nodesToRemove:m,edgesToRemove:x,nodes:j,edges:w,onBeforeDelete:z}),O=I.length>0,R=A.length>0;if(O){const V=I.map(r0);C==null||C(I),M(V)}if(R){const V=A.map(r0);E==null||E(A),b(V)}return(R||O)&&(S==null||S({nodes:A,edges:I})),{deletedNodes:A,deletedEdges:I}},getIntersectingNodes:(m,x=!0,j)=>{const w=Mm(m),E=w?m:p(m),C=j!==void 0;return E?(j||s.getState().nodes).filter(b=>{const M=s.getState().nodeLookup.get(b.id);if(M&&!w&&(b.id===m.id||!M.internals.positionAbsolute))return!1;const S=ul(C?b:M),z=_a(S,E);return x&&z>0||z>=S.width*S.height||z>=E.width*E.height}):[]},isNodeIntersecting:(m,x,j=!0)=>{const E=Mm(m)?m:p(m);if(!E)return!1;const C=_a(E,x);return j&&C>0||C>=x.width*x.height||C>=E.width*E.height},updateNode:y,updateNodeData:(m,x,j={replace:!1})=>{y(m,w=>{const E=typeof x=="function"?x(w):x;return j.replace?{...w,data:E}:{...w,data:{...w.data,...E}}},j)},updateEdge:g,updateEdgeData:(m,x,j={replace:!1})=>{g(m,w=>{const E=typeof x=="function"?x(w):x;return j.replace?{...w,data:E}:{...w,data:{...w.data,...E}}},j)},getNodesBounds:m=>{const{nodeLookup:x,nodeOrigin:j}=s.getState();return VS(m,{nodeLookup:x,nodeOrigin:j})},getHandleConnections:({type:m,id:x,nodeId:j})=>{var w;return Array.from(((w=s.getState().connectionLookup.get(`${j}-${m}${x?`-${x}`:""}`))==null?void 0:w.values())??[])},getNodeConnections:({type:m,handleId:x,nodeId:j})=>{var w;return Array.from(((w=s.getState().connectionLookup.get(`${j}${m?x?`-${m}-${x}`:`-${m}`:""}`))==null?void 0:w.values())??[])},fitView:async m=>{const x=s.getState().fitViewResolver??KS();return s.setState({fitViewQueued:!0,fitViewOptions:m,fitViewResolver:x}),i.nodeQueue.push(j=>[...j]),x.promise}}},[]);return k.useMemo(()=>({...o,...e,viewportInitialized:a}),[a])}const l0=e=>e.selected,Nb=typeof window<"u"?window:void 0;function Sb({deleteKeyCode:e,multiSelectionKeyCode:s}){const i=Ve(),{deleteElements:a}=Ga(),o=fl(e,{actInsideInputWithModifier:!1}),c=fl(s,{target:Nb});k.useEffect(()=>{if(o){const{edges:d,nodes:f}=i.getState();a({nodes:f.filter(l0),edges:d.filter(l0)}),i.setState({nodesSelectionActive:!1})}},[o]),k.useEffect(()=>{i.setState({multiSelectionActive:c})},[c])}function bb(e){const s=Ve();k.useEffect(()=>{const i=()=>{var o,c,d,f;if(!e.current||!(((c=(o=e.current).checkVisibility)==null?void 0:c.call(o))??!0))return!1;const a=xf(e.current);(a.height===0||a.width===0)&&((f=(d=s.getState()).onError)==null||f.call(d,"004",hn.error004())),s.setState({width:a.width||500,height:a.height||500})};if(e.current){i(),window.addEventListener("resize",i);const a=new ResizeObserver(()=>i());return a.observe(e.current),()=>{window.removeEventListener("resize",i),a&&e.current&&a.unobserve(e.current)}}},[])}const Za={position:"absolute",width:"100%",height:"100%",top:0,left:0},Cb=e=>({userSelectionActive:e.userSelectionActive,lib:e.lib,connectionInProgress:e.connection.inProgress});function Eb({onPaneContextMenu:e,zoomOnScroll:s=!0,zoomOnPinch:i=!0,panOnScroll:a=!1,panActivationKeyPressed:o,panOnScrollSpeed:c=.5,panOnScrollMode:d=Ur.Free,zoomOnDoubleClick:f=!0,panOnDrag:p=!0,defaultViewport:y,translateExtent:g,minZoom:m,maxZoom:x,zoomActivationKeyCode:j,preventScrolling:w=!0,children:E,noWheelClassName:C,noPanClassName:b,onViewportChange:M,isControlledViewport:S,paneClickDistance:z,selectionOnDrag:A}){const I=Ve(),O=k.useRef(null),{userSelectionActive:R,lib:V,connectionInProgress:te}=Te(Cb,Qe),G=fl(j),ne=k.useRef();bb(O);const Z=k.useCallback(P=>{M==null||M({x:P[0],y:P[1],zoom:P[2]}),S||I.setState({transform:P})},[M,S]);return k.useEffect(()=>{if(O.current){ne.current=T4({domNode:O.current,minZoom:m,maxZoom:x,translateExtent:g,viewport:y,onDraggingChange:U=>I.setState(F=>F.paneDragging===U?F:{paneDragging:U}),onPanZoomStart:(U,F)=>{const{onViewportChangeStart:D,onMoveStart:H}=I.getState();H==null||H(U,F),D==null||D(F)},onPanZoom:(U,F)=>{const{onViewportChange:D,onMove:H}=I.getState();H==null||H(U,F),D==null||D(F)},onPanZoomEnd:(U,F)=>{const{onViewportChangeEnd:D,onMoveEnd:H}=I.getState();H==null||H(U,F),D==null||D(F)}});const{x:P,y:W,zoom:q}=ne.current.getViewport();return I.setState({panZoom:ne.current,transform:[P,W,q],domNode:O.current.closest(".react-flow")}),()=>{var U;(U=ne.current)==null||U.destroy()}}},[]),k.useEffect(()=>{var P;(P=ne.current)==null||P.update({onPaneContextMenu:e,zoomOnScroll:s,zoomOnPinch:i,panOnScroll:a,panActivationKeyPressed:o,panOnScrollSpeed:c,panOnScrollMode:d,zoomOnDoubleClick:f,panOnDrag:p,zoomActivationKeyPressed:G,preventScrolling:w,noPanClassName:b,userSelectionActive:R,noWheelClassName:C,lib:V,onTransformChange:Z,connectionInProgress:te,selectionOnDrag:A,paneClickDistance:z})},[e,s,i,a,o,c,d,f,p,G,w,b,R,C,V,Z,te,A,z]),n.jsx("div",{className:"react-flow__renderer",ref:O,style:Za,children:E})}const _b=e=>({userSelectionActive:e.userSelectionActive,userSelectionRect:e.userSelectionRect});function Mb(){const{userSelectionActive:e,userSelectionRect:s}=Te(_b,Qe);return e&&s?n.jsx("div",{className:"react-flow__selection react-flow__container",style:{width:s.width,height:s.height,transform:`translate(${s.x}px, ${s.y}px)`}}):null}const fd=(e,s)=>i=>{i.target===s.current&&(e==null||e(i))},zb=e=>({userSelectionActive:e.userSelectionActive,elementsSelectable:e.elementsSelectable,dragging:e.paneDragging,panBy:e.panBy,autoPanSpeed:e.autoPanSpeed});function Pb({isSelecting:e,selectionKeyPressed:s,selectionMode:i=cl.Full,panOnDrag:a,autoPanOnSelection:o,paneClickDistance:c,selectionOnDrag:d,onSelectionStart:f,onSelectionEnd:p,onPaneClick:y,onPaneContextMenu:g,onPaneScroll:m,onPaneMouseEnter:x,onPaneMouseMove:j,onPaneMouseLeave:w,children:E}){const C=k.useRef(0),b=Ve(),{userSelectionActive:M,elementsSelectable:S,dragging:z,panBy:A,autoPanSpeed:I}=Te(zb,Qe),O=S&&(e||M),R=k.useRef(null),V=k.useRef(),te=k.useRef(new Set),G=k.useRef(new Set),ne=k.useRef(!1),Z=k.useRef(!1),P=k.useRef({x:0,y:0}),W=k.useRef(!1),q=Q=>{if(Z.current||ne.current||b.getState().connection.inProgress){Z.current=!1,ne.current=!1;return}y==null||y(Q),b.getState().resetSelectedElements(),b.setState({nodesSelectionActive:!1})},U=Q=>{if(Array.isArray(a)&&(a!=null&&a.includes(2))){Q.preventDefault();return}g==null||g(Q)},F=m?Q=>m(Q):void 0,D=Q=>{Z.current&&(Q.stopPropagation(),Z.current=!1)},H=Q=>{var $e,gt;if(Q.pointerType==="touch"&&a!==!1&&!s)return;const{domNode:ce,transform:xe}=b.getState();if(V.current=ce==null?void 0:ce.getBoundingClientRect(),!V.current)return;const ke=Q.target===R.current;if(!ke&&!!Q.target.closest(".nokey")||!e||!(d&&ke||s)||Q.button!==0||!Q.isPrimary)return;(gt=($e=Q.target)==null?void 0:$e.setPointerCapture)==null||gt.call($e,Q.pointerId),Z.current=!1;const{x:Ce,y:_e}=un(Q.nativeEvent,V.current),ze=Cl({x:Ce,y:_e},xe);b.setState({userSelectionRect:{width:0,height:0,startX:ze.x,startY:ze.y,x:Ce,y:_e}}),ke||(Q.stopPropagation(),Q.preventDefault())};function _(Q,ce){const{userSelectionRect:xe}=b.getState();if(!xe)return;const{transform:ke,nodeLookup:je,edgeLookup:Ne,connectionLookup:Ce,triggerNodeChanges:_e,triggerEdgeChanges:ze,defaultEdgeOptions:$e}=b.getState(),gt={x:xe.startX,y:xe.startY},{x:wt,y:ut}=Ks(gt,ke),dt={startX:gt.x,startY:gt.y,x:Q<wt?Q:wt,y:ce<ut?ce:ut,width:Math.abs(Q-wt),height:Math.abs(ce-ut)},_n=te.current,gn=G.current;te.current=new Set(hf(je,dt,ke,i===cl.Partial,!0).map(kt=>kt.id)),G.current=new Set;const yn=($e==null?void 0:$e.selectable)??!0;for(const kt of te.current){const Ot=Ce.get(kt);if(Ot)for(const{edgeId:zt}of Ot.values()){const Bt=Ne.get(zt);Bt&&(Bt.selectable??yn)&&G.current.add(zt)}}if(!zm(_n,te.current)){const kt=Ls(je,te.current,!0);_e(kt)}if(!zm(gn,G.current)){const kt=Ls(Ne,G.current);ze(kt)}b.setState({userSelectionRect:dt,userSelectionActive:!0,nodesSelectionActive:!1})}function L(){if(!o||!V.current)return;const[Q,ce]=pf(P.current,V.current,I);A({x:Q,y:ce}).then(xe=>{if(!Z.current||!xe){C.current=requestAnimationFrame(L);return}const{x:ke,y:je}=P.current;_(ke,je),C.current=requestAnimationFrame(L)})}const J=()=>{cancelAnimationFrame(C.current),C.current=0,W.current=!1};k.useEffect(()=>()=>J(),[]);const ee=Q=>{const{userSelectionRect:ce,transform:xe,resetSelectedElements:ke}=b.getState();if(!V.current||!ce)return;const{x:je,y:Ne}=un(Q.nativeEvent,V.current);P.current={x:je,y:Ne};const Ce=Ks({x:ce.startX,y:ce.startY},xe);if(!Z.current){const _e=s?0:c;if(Math.hypot(je-Ce.x,Ne-Ce.y)<=_e)return;ke(),f==null||f(Q)}Z.current=!0,W.current||(L(),W.current=!0),_(je,Ne)},oe=Q=>{var ce,xe;if(!O){Q.target===R.current&&b.getState().connection.inProgress&&(ne.current=!0);return}Q.button===0&&((xe=(ce=Q.target)==null?void 0:ce.releasePointerCapture)==null||xe.call(ce,Q.pointerId),!M&&Q.target===R.current&&b.getState().userSelectionRect&&(q==null||q(Q)),b.setState({userSelectionActive:!1,userSelectionRect:null}),Z.current&&(p==null||p(Q),b.setState({nodesSelectionActive:te.current.size>0})),J())},de=Q=>{var ce,xe;(xe=(ce=Q.target)==null?void 0:ce.releasePointerCapture)==null||xe.call(ce,Q.pointerId),J()},he=a===!0||Array.isArray(a)&&a.includes(0);return n.jsxs("div",{className:et(["react-flow__pane",{draggable:he,dragging:z,selection:e}]),onClick:O?void 0:fd(q,R),onContextMenu:fd(U,R),onWheel:fd(F,R),onPointerEnter:O?void 0:x,onPointerMove:O?ee:j,onPointerUp:oe,onPointerCancel:O?de:void 0,onPointerDownCapture:O?H:void 0,onClickCapture:O?D:void 0,onPointerLeave:w,ref:R,style:Za,children:[E,n.jsx(Mb,{})]})}function Ad({id:e,store:s,unselect:i=!1,nodeRef:a}){const{addSelectedNodes:o,unselectNodesAndEdges:c,multiSelectionActive:d,nodeLookup:f,onError:p}=s.getState(),y=f.get(e);if(!y){p==null||p("012",hn.error012(e));return}s.setState({nodesSelectionActive:!1}),y.selected?(i||y.selected&&d)&&(c({nodes:[y],edges:[]}),requestAnimationFrame(()=>{var g;return(g=a==null?void 0:a.current)==null?void 0:g.blur()})):o([e])}function Xg({nodeRef:e,disabled:s=!1,noDragClassName:i,handleSelector:a,nodeId:o,isSelectable:c,nodeClickDistance:d}){const f=Ve(),[p,y]=k.useState(!1),g=k.useRef();return k.useEffect(()=>{if(!s)return g.current=v4({getStoreItems:()=>f.getState(),onNodeMouseDown:m=>{Ad({id:m,store:f,nodeRef:e})},onDragStart:()=>{y(!0)},onDragStop:()=>{y(!1)}}),()=>{var m;(m=g.current)==null||m.destroy(),g.current=void 0}},[s,f,e]),k.useEffect(()=>{s||!e.current||!g.current||g.current.update({noDragClassName:i,handleSelector:a,domNode:e.current,isSelectable:c,nodeId:o,nodeClickDistance:d})},[i,a,s,c,e,o,d]),p}const Rb=e=>s=>s.selected&&(s.draggable||e&&typeof s.draggable>"u");function Yg(){const e=Ve();return k.useCallback(i=>{const{nodeExtent:a,snapToGrid:o,snapGrid:c,nodesDraggable:d,onError:f,updateNodePositions:p,nodeLookup:y,nodeOrigin:g}=e.getState(),m=new Map,x=Rb(d),j=o?c[0]:5,w=o?c[1]:5,E=i.direction.x*j*i.factor,C=i.direction.y*w*i.factor;for(const[,b]of y){if(!x(b))continue;let M={x:b.internals.positionAbsolute.x+E,y:b.internals.positionAbsolute.y+C};o&&(M=bl(M,c));const{position:S,positionAbsolute:z}=cg({nodeId:b.id,nextPosition:M,nodeLookup:y,nodeExtent:a,nodeOrigin:g,onError:f});b.position=S,b.internals.positionAbsolute=z,m.set(b.id,b)}p(m)},[])}const kf=k.createContext(null),Tb=kf.Provider;kf.Consumer;const Qg=()=>k.useContext(kf),Lb=e=>({connectOnClick:e.connectOnClick,noPanClassName:e.noPanClassName,rfId:e.rfId}),Kg=k.createContext(null);function Ab({children:e}){const s=Te(Lb,Qe);return n.jsx(Kg.Provider,{value:s,children:e})}function Ib(){const e=k.useContext(Kg);if(!e)throw new Error("useHandleConfig must be used within a HandleConfigProvider");return e}const $b={connectingFrom:!1,connectingTo:!1,clickConnecting:!1,isPossibleEndHandle:!0,connectionInProcess:!1,clickConnectionInProcess:!1,valid:!1},Db=(e,s,i)=>a=>{const{connectionClickStartHandle:o,connectionMode:c,connection:d}=a,{fromHandle:f,toHandle:p,isValid:y}=d;if(!f&&!o)return $b;const g=(p==null?void 0:p.nodeId)===e&&(p==null?void 0:p.id)===s&&(p==null?void 0:p.type)===i;return{connectingFrom:(f==null?void 0:f.nodeId)===e&&(f==null?void 0:f.id)===s&&(f==null?void 0:f.type)===i,connectingTo:g,clickConnecting:(o==null?void 0:o.nodeId)===e&&(o==null?void 0:o.id)===s&&(o==null?void 0:o.type)===i,isPossibleEndHandle:c===Ys.Strict?(f==null?void 0:f.type)!==i:e!==(f==null?void 0:f.nodeId)||s!==(f==null?void 0:f.id),connectionInProcess:!!f,clickConnectionInProcess:!!o,valid:g&&y}};function Fb({type:e="source",position:s=we.Top,isValidConnection:i,isConnectable:a=!0,isConnectableStart:o=!0,isConnectableEnd:c=!0,id:d,onConnect:f,children:p,className:y,onMouseDown:g,onTouchStart:m,...x},j){var W,q;const w=d||null,E=e==="target",C=Ve(),b=Qg(),{connectOnClick:M,noPanClassName:S,rfId:z}=Ib(),{connectingFrom:A,connectingTo:I,clickConnecting:O,isPossibleEndHandle:R,connectionInProcess:V,clickConnectionInProcess:te,valid:G}=Te(Db(b,w,e),Qe);b||(q=(W=C.getState()).onError)==null||q.call(W,"010",hn.error010());const ne=U=>{const{defaultEdgeOptions:F,onConnect:D,hasDefaultEdges:H}=C.getState(),_={...F,...U};if(H){const{edges:L,setEdges:J,onError:ee}=C.getState();J(Vg(_,L,{onError:ee}))}D==null||D(_),f==null||f(_)},Z=U=>{if(!b)return;const F=vg(U.nativeEvent);if(o&&(F&&U.button===0||!F)){const D=C.getState();Ld.onPointerDown(U.nativeEvent,{handleDomNode:U.currentTarget,autoPanOnConnect:D.autoPanOnConnect,connectionMode:D.connectionMode,connectionRadius:D.connectionRadius,domNode:D.domNode,nodeLookup:D.nodeLookup,lib:D.lib,isTarget:E,handleId:w,nodeId:b,flowId:D.rfId,panBy:D.panBy,cancelConnection:D.cancelConnection,onConnectStart:D.onConnectStart,onConnectEnd:(...H)=>{var _,L;return(L=(_=C.getState()).onConnectEnd)==null?void 0:L.call(_,...H)},updateConnection:D.updateConnection,onConnect:ne,isValidConnection:i||((...H)=>{var _,L;return((L=(_=C.getState()).isValidConnection)==null?void 0:L.call(_,...H))??!0}),getTransform:()=>C.getState().transform,getFromHandle:()=>C.getState().connection.fromHandle,autoPanSpeed:D.autoPanSpeed,dragThreshold:D.connectionDragThreshold})}F?g==null||g(U):m==null||m(U)},P=U=>{const{onClickConnectStart:F,onClickConnectEnd:D,connectionClickStartHandle:H,connectionMode:_,isValidConnection:L,lib:J,rfId:ee,nodeLookup:oe,connection:de}=C.getState();if(!b||!H&&!o)return;if(!H){F==null||F(U.nativeEvent,{nodeId:b,handleId:w,handleType:e}),C.setState({connectionClickStartHandle:{nodeId:b,type:e,id:w}});return}const he=gg(U.target),Q=i||L,{connection:ce,isValid:xe}=Ld.isValid(U.nativeEvent,{handle:{nodeId:b,id:w,type:e},connectionMode:_,fromNodeId:H.nodeId,fromHandleId:H.id||null,fromType:H.type,isValidConnection:Q,flowId:ee,doc:he,lib:J,nodeLookup:oe});xe&&ce&&ne(ce);const ke=structuredClone(de);delete ke.inProgress,ke.toPosition=ke.toHandle?ke.toHandle.position:null,D==null||D(U,ke),C.setState({connectionClickStartHandle:null})};return n.jsx("div",{"data-handleid":w,"data-nodeid":b,"data-handlepos":s,"data-id":`${z}-${b}-${w}-${e}`,className:et(["react-flow__handle",`react-flow__handle-${s}`,"nodrag",S,y,{source:!E,target:E,connectable:a,connectablestart:o,connectableend:c,clickconnecting:O,connectingfrom:A,connectingto:I,valid:G,connectionindicator:a&&(!V||R)&&(V||te?c:o)}]),onMouseDown:Z,onTouchStart:Z,onClick:M?P:void 0,ref:j,...x,children:p})}const Xr=k.memo(Wg(Fb));function Hb({data:e,isConnectable:s,sourcePosition:i=we.Bottom}){return n.jsxs(n.Fragment,{children:[e==null?void 0:e.label,n.jsx(Xr,{type:"source",position:i,isConnectable:s})]})}function Ob({data:e,isConnectable:s,targetPosition:i=we.Top,sourcePosition:a=we.Bottom}){return n.jsxs(n.Fragment,{children:[n.jsx(Xr,{type:"target",position:i,isConnectable:s}),e==null?void 0:e.label,n.jsx(Xr,{type:"source",position:a,isConnectable:s})]})}function Bb(){return null}function Vb({data:e,isConnectable:s,targetPosition:i=we.Top}){return n.jsxs(n.Fragment,{children:[n.jsx(Xr,{type:"target",position:i,isConnectable:s}),e==null?void 0:e.label]})}const Ma={ArrowUp:{x:0,y:-1},ArrowDown:{x:0,y:1},ArrowLeft:{x:-1,y:0},ArrowRight:{x:1,y:0}},o0={input:Hb,default:Ob,output:Vb,group:Bb};function Wb(e){var s,i,a,o;return e.internals.handleBounds===void 0?{width:e.width??e.initialWidth??((s=e.style)==null?void 0:s.width),height:e.height??e.initialHeight??((i=e.style)==null?void 0:i.height)}:{width:e.width??((a=e.style)==null?void 0:a.width),height:e.height??((o=e.style)==null?void 0:o.height)}}const qb=e=>{const{width:s,height:i,x:a,y:o}=Sl(e.nodeLookup,{filter:c=>!!c.selected});return{width:cn(s)?s:null,height:cn(i)?i:null,userSelectionActive:e.userSelectionActive,transformString:`translate(${e.transform[0]}px,${e.transform[1]}px) scale(${e.transform[2]}) translate(${a}px,${o}px)`}};function Ub({onSelectionContextMenu:e,noPanClassName:s,disableKeyboardA11y:i}){const a=Ve(),{width:o,height:c,transformString:d,userSelectionActive:f}=Te(qb,Qe),p=Yg(),y=k.useRef(null);k.useEffect(()=>{var j;i||(j=y.current)==null||j.focus({preventScroll:!0})},[i]);const g=!f&&o!==null&&c!==null;if(Xg({nodeRef:y,disabled:!g}),!g)return null;const m=e?j=>{const w=a.getState().nodes.filter(E=>E.selected);e(j,w)}:void 0,x=j=>{Object.prototype.hasOwnProperty.call(Ma,j.key)&&(j.preventDefault(),p({direction:Ma[j.key],factor:j.shiftKey?4:1}))};return n.jsx("div",{className:et(["react-flow__nodesselection","react-flow__container",s]),style:{transform:d},children:n.jsx("div",{ref:y,className:"react-flow__nodesselection-rect",onContextMenu:m,tabIndex:i?void 0:-1,onKeyDown:i?void 0:x,style:{width:o,height:c}})})}const a0=typeof window<"u"?window:void 0,Xb=e=>({nodesSelectionActive:e.nodesSelectionActive,userSelectionActive:e.userSelectionActive});function Gg({children:e,onPaneClick:s,onPaneMouseEnter:i,onPaneMouseMove:a,onPaneMouseLeave:o,onPaneContextMenu:c,onPaneScroll:d,paneClickDistance:f,deleteKeyCode:p,selectionKeyCode:y,selectionOnDrag:g,selectionMode:m,onSelectionStart:x,onSelectionEnd:j,multiSelectionKeyCode:w,panActivationKeyCode:E,zoomActivationKeyCode:C,elementsSelectable:b,zoomOnScroll:M,zoomOnPinch:S,panOnScroll:z,panOnScrollSpeed:A,panOnScrollMode:I,zoomOnDoubleClick:O,panOnDrag:R,autoPanOnSelection:V,defaultViewport:te,translateExtent:G,minZoom:ne,maxZoom:Z,preventScrolling:P,onSelectionContextMenu:W,noWheelClassName:q,noPanClassName:U,disableKeyboardA11y:F,onViewportChange:D,isControlledViewport:H}){const{nodesSelectionActive:_,userSelectionActive:L}=Te(Xb,Qe),J=fl(y,{target:a0}),ee=fl(E,{target:a0}),oe=ee||R,de=ee||z,he=g&&oe!==!0,Q=J||L||he;return Sb({deleteKeyCode:p,multiSelectionKeyCode:w}),n.jsx(Eb,{onPaneContextMenu:c,elementsSelectable:b,zoomOnScroll:M,zoomOnPinch:S,panOnScroll:de,panActivationKeyPressed:ee,panOnScrollSpeed:A,panOnScrollMode:I,zoomOnDoubleClick:O,panOnDrag:!J&&oe,defaultViewport:te,translateExtent:G,minZoom:ne,maxZoom:Z,zoomActivationKeyCode:C,preventScrolling:P,noWheelClassName:q,noPanClassName:U,onViewportChange:D,isControlledViewport:H,paneClickDistance:f,selectionOnDrag:he,children:n.jsxs(Pb,{onSelectionStart:x,onSelectionEnd:j,onPaneClick:s,onPaneMouseEnter:i,onPaneMouseMove:a,onPaneMouseLeave:o,onPaneContextMenu:c,onPaneScroll:d,panOnDrag:oe,autoPanOnSelection:V,isSelecting:!!Q,selectionMode:m,selectionKeyPressed:J,paneClickDistance:f,selectionOnDrag:he,children:[e,_&&n.jsx(Ub,{onSelectionContextMenu:W,noPanClassName:U,disableKeyboardA11y:F})]})})}Gg.displayName="FlowRenderer";const Yb=k.memo(Gg),Qb=e=>s=>e?hf(s.nodeLookup,{x:0,y:0,width:s.width,height:s.height},s.transform,!0).map(i=>i.id):Array.from(s.nodeLookup.keys());function Kb(e){return Te(k.useCallback(Qb(e),[e]),Qe)}const Gb=e=>e.updateNodeInternals;function Zb(){const e=Te(Gb),[s]=k.useState(()=>typeof ResizeObserver>"u"?null:new ResizeObserver(i=>{const a=new Map;i.forEach(o=>{const c=o.target.getAttribute("data-id");a.set(c,{id:c,nodeElement:o.target,force:!0})}),e(a)}));return k.useEffect(()=>()=>{s==null||s.disconnect()},[s]),s}function Jb({node:e,nodeType:s,hasDimensions:i,resizeObserver:a}){const o=Ve(),c=k.useRef(null),d=k.useRef(null),f=k.useRef(e.sourcePosition),p=k.useRef(e.targetPosition),y=k.useRef(s),g=i&&!!e.internals.handleBounds;return k.useEffect(()=>{c.current&&!e.hidden&&(!g||d.current!==c.current)&&(d.current&&(a==null||a.unobserve(d.current)),a==null||a.observe(c.current),d.current=c.current)},[g,e.hidden]),k.useEffect(()=>()=>{d.current&&(a==null||a.unobserve(d.current),d.current=null)},[]),k.useEffect(()=>{if(c.current){const m=y.current!==s,x=f.current!==e.sourcePosition,j=p.current!==e.targetPosition;(m||x||j)&&(y.current=s,f.current=e.sourcePosition,p.current=e.targetPosition,o.getState().updateNodeInternals(new Map([[e.id,{id:e.id,nodeElement:c.current,force:!0}]])))}},[e.id,s,e.sourcePosition,e.targetPosition]),c}function e3({id:e,onClick:s,onMouseEnter:i,onMouseMove:a,onMouseLeave:o,onContextMenu:c,onDoubleClick:d,nodesDraggable:f,elementsSelectable:p,nodesConnectable:y,nodesFocusable:g,resizeObserver:m,noDragClassName:x,noPanClassName:j,disableKeyboardA11y:w,rfId:E,nodeTypes:C,nodeClickDistance:b,onError:M}){const{node:S,internals:z,isParent:A}=Te(Q=>{const ce=Q.nodeLookup.get(e),xe=Q.parentLookup.has(e);return{node:ce,internals:ce.internals,isParent:xe}},Qe);let I=S.type||"default",O=(C==null?void 0:C[I])||o0[I];O===void 0&&(M==null||M("003",hn.error003(I)),I="default",O=(C==null?void 0:C.default)||o0.default);const R=!!(S.draggable||f&&typeof S.draggable>"u"),V=!!(S.selectable||p&&typeof S.selectable>"u"),te=!!(S.connectable||y&&typeof S.connectable>"u"),G=!!(S.focusable||g&&typeof S.focusable>"u"),ne=Ve(),Z=pg(S),P=Jb({node:S,nodeType:I,hasDimensions:Z,resizeObserver:m}),W=Xg({nodeRef:P,disabled:S.hidden||!R,noDragClassName:x,handleSelector:S.dragHandle,nodeId:e,isSelectable:V,nodeClickDistance:b}),q=Yg();if(S.hidden)return null;const U=xn(S),F=Wb(S),D=V||R||s||i||a||o,H=i?Q=>i(Q,{...z.userNode}):void 0,_=a?Q=>a(Q,{...z.userNode}):void 0,L=o?Q=>o(Q,{...z.userNode}):void 0,J=c?Q=>c(Q,{...z.userNode}):void 0,ee=d?Q=>d(Q,{...z.userNode}):void 0,oe=Q=>{const{selectNodesOnDrag:ce,nodeDragThreshold:xe}=ne.getState();V&&(!ce||!R||xe>0)&&Ad({id:e,store:ne,nodeRef:P}),s&&s(Q,{...z.userNode})},de=Q=>{if(!(yg(Q.nativeEvent)||w)){if(ig.includes(Q.key)&&V){const ce=Q.key==="Escape";Ad({id:e,store:ne,unselect:ce,nodeRef:P})}else if(R&&S.selected&&Object.prototype.hasOwnProperty.call(Ma,Q.key)){Q.preventDefault();const{ariaLabelConfig:ce}=ne.getState();ne.setState({ariaLiveMessage:ce["node.a11yDescription.ariaLiveMessage"]({direction:Q.key.replace("Arrow","").toLowerCase(),x:~~z.positionAbsolute.x,y:~~z.positionAbsolute.y})}),q({direction:Ma[Q.key],factor:Q.shiftKey?4:1})}}},he=()=>{var Ce;if(w||!((Ce=P.current)!=null&&Ce.matches(":focus-visible")))return;const{transform:Q,width:ce,height:xe,autoPanOnNodeFocus:ke,setCenter:je}=ne.getState();if(!ke)return;hf(new Map([[e,S]]),{x:0,y:0,width:ce,height:xe},Q,!0).length>0||je(S.position.x+U.width/2,S.position.y+U.height/2,{zoom:Q[2]})};return n.jsx("div",{className:et(["react-flow__node",`react-flow__node-${I}`,{[j]:R},S.className,{selected:S.selected,selectable:V,parent:A,draggable:R,dragging:W}]),ref:P,style:{zIndex:z.z,transform:`translate(${z.positionAbsolute.x}px,${z.positionAbsolute.y}px)`,pointerEvents:D?"all":"none",visibility:Z?"visible":"hidden",...S.style,...F},"data-id":e,"data-testid":`rf__node-${e}`,onMouseEnter:H,onMouseMove:_,onMouseLeave:L,onContextMenu:J,onClick:oe,onDoubleClick:ee,onKeyDown:G?de:void 0,tabIndex:G?0:void 0,onFocus:G?he:void 0,role:S.ariaRole??(G?"group":void 0),"aria-roledescription":"node","aria-describedby":w?void 0:`${$g}-${E}`,"aria-label":S.ariaLabel,...S.domAttributes,children:n.jsx(Tb,{value:e,children:n.jsx(O,{id:e,data:S.data,type:I,positionAbsoluteX:z.positionAbsolute.x,positionAbsoluteY:z.positionAbsolute.y,selected:S.selected??!1,selectable:V,draggable:R,deletable:S.deletable??!0,isConnectable:te,sourcePosition:S.sourcePosition,targetPosition:S.targetPosition,dragging:W,dragHandle:S.dragHandle,zIndex:z.z,parentId:S.parentId,...U})})})}var t3=k.memo(e3);const n3=e=>({nodesConnectable:e.nodesConnectable,nodesFocusable:e.nodesFocusable,elementsSelectable:e.elementsSelectable,onError:e.onError});function Zg(e){const{nodesConnectable:s,nodesFocusable:i,elementsSelectable:a,onError:o}=Te(n3,Qe),c=Kb(e.onlyRenderVisibleElements),d=Zb();return n.jsx("div",{className:"react-flow__nodes",style:Za,children:c.map(f=>n.jsx(t3,{id:f,nodeTypes:e.nodeTypes,nodeExtent:e.nodeExtent,onClick:e.onNodeClick,onMouseEnter:e.onNodeMouseEnter,onMouseMove:e.onNodeMouseMove,onMouseLeave:e.onNodeMouseLeave,onContextMenu:e.onNodeContextMenu,onDoubleClick:e.onNodeDoubleClick,noDragClassName:e.noDragClassName,noPanClassName:e.noPanClassName,rfId:e.rfId,disableKeyboardA11y:e.disableKeyboardA11y,resizeObserver:d,nodesDraggable:e.nodesDraggable??!0,nodesConnectable:s,nodesFocusable:i,elementsSelectable:a,nodeClickDistance:e.nodeClickDistance,onError:o},f))})}Zg.displayName="NodeRenderer";const r3=k.memo(Zg);function s3(e){return Te(k.useCallback(i=>{if(!e)return i.edges.map(o=>o.id);const a=[];if(i.width&&i.height)for(const o of i.edges){const c=i.nodeLookup.get(o.source),d=i.nodeLookup.get(o.target);c&&d&&e4({sourceNode:c,targetNode:d,width:i.width,height:i.height,transform:i.transform})&&a.push(o.id)}return a},[e]),Qe)}const i3=({color:e="none",strokeWidth:s=1})=>{const i={strokeWidth:s,...e&&{stroke:e}};return n.jsx("polyline",{className:"arrow",style:i,strokeLinecap:"round",fill:"none",strokeLinejoin:"round",points:"-5,-4 0,0 -5,4"})},l3=({color:e="none",strokeWidth:s=1})=>{const i={strokeWidth:s,...e&&{stroke:e,fill:e}};return n.jsx("polyline",{className:"arrowclosed",style:i,strokeLinecap:"round",strokeLinejoin:"round",points:"-5,-4 0,0 -5,4 -5,-4"})},c0={[Ca.Arrow]:i3,[Ca.ArrowClosed]:l3};function o3(e){const s=Ve();return k.useMemo(()=>{var o,c;return Object.prototype.hasOwnProperty.call(c0,e)?c0[e]:((c=(o=s.getState()).onError)==null||c.call(o,"009",hn.error009(e)),null)},[e])}const a3=({id:e,type:s,color:i,width:a=12.5,height:o=12.5,markerUnits:c="strokeWidth",strokeWidth:d,orient:f="auto-start-reverse"})=>{const p=o3(s);return p?n.jsx("marker",{className:"react-flow__arrowhead",id:e,markerWidth:`${a}`,markerHeight:`${o}`,viewBox:"-10 -10 20 20",markerUnits:c,orient:f,refX:"0",refY:"0",children:n.jsx(p,{color:i,strokeWidth:d})}):null},Jg=({defaultColor:e,rfId:s})=>{const i=Te(c=>c.edges),a=Te(c=>c.defaultEdgeOptions),o=k.useMemo(()=>a4(i,{id:s,defaultColor:e,defaultMarkerStart:a==null?void 0:a.markerStart,defaultMarkerEnd:a==null?void 0:a.markerEnd}),[i,a,s,e]);return o.length?n.jsx("svg",{className:"react-flow__marker","aria-hidden":"true",children:n.jsx("defs",{children:o.map(c=>n.jsx(a3,{id:c.id,type:c.type,color:c.color,width:c.width,height:c.height,markerUnits:c.markerUnits,strokeWidth:c.strokeWidth,orient:c.orient},c.id))})}):null};Jg.displayName="MarkerDefinitions";var c3=k.memo(Jg);function e1({x:e,y:s,label:i,labelStyle:a,labelShowBg:o=!0,labelBgStyle:c,labelBgPadding:d=[2,4],labelBgBorderRadius:f=2,children:p,className:y,...g}){const[m,x]=k.useState({x:1,y:0,width:0,height:0}),j=et(["react-flow__edge-textwrapper",y]),w=k.useRef(null);return k.useEffect(()=>{if(w.current){const E=w.current.getBBox();x({x:E.x,y:E.y,width:E.width,height:E.height})}},[i]),i?n.jsxs("g",{transform:`translate(${e-m.width/2} ${s-m.height/2})`,className:j,visibility:m.width?"visible":"hidden",...g,children:[o&&n.jsx("rect",{width:m.width+2*d[0],x:-d[0],y:-d[1],height:m.height+2*d[1],className:"react-flow__edge-textbg",style:c,rx:f,ry:f}),n.jsx("text",{className:"react-flow__edge-text",y:m.height/2,dy:"0.3em",ref:w,style:a,children:i}),p]}):null}e1.displayName="EdgeText";const u3=k.memo(e1);function Ja({path:e,labelX:s,labelY:i,label:a,labelStyle:o,labelShowBg:c,labelBgStyle:d,labelBgPadding:f,labelBgBorderRadius:p,interactionWidth:y=20,...g}){return n.jsxs(n.Fragment,{children:[n.jsx("path",{...g,d:e,fill:"none",className:et(["react-flow__edge-path",g.className])}),y?n.jsx("path",{d:e,fill:"none",strokeOpacity:0,strokeWidth:y,className:"react-flow__edge-interaction"}):null,a&&cn(s)&&cn(i)?n.jsx(u3,{x:s,y:i,label:a,labelStyle:o,labelShowBg:c,labelBgStyle:d,labelBgPadding:f,labelBgBorderRadius:p}):null]})}function u0({pos:e,x1:s,y1:i,x2:a,y2:o}){return e===we.Left||e===we.Right?[.5*(s+a),i]:[s,.5*(i+o)]}function t1({sourceX:e,sourceY:s,sourcePosition:i=we.Bottom,targetX:a,targetY:o,targetPosition:c=we.Top}){const[d,f]=u0({pos:i,x1:e,y1:s,x2:a,y2:o}),[p,y]=u0({pos:c,x1:a,y1:o,x2:e,y2:s}),[g,m,x,j]=jg({sourceX:e,sourceY:s,targetX:a,targetY:o,sourceControlX:d,sourceControlY:f,targetControlX:p,targetControlY:y});return[`M${e},${s} C${d},${f} ${p},${y} ${a},${o}`,g,m,x,j]}function n1(e){return k.memo(({id:s,sourceX:i,sourceY:a,targetX:o,targetY:c,sourcePosition:d,targetPosition:f,label:p,labelStyle:y,labelShowBg:g,labelBgStyle:m,labelBgPadding:x,labelBgBorderRadius:j,style:w,markerEnd:E,markerStart:C,interactionWidth:b})=>{const[M,S,z]=t1({sourceX:i,sourceY:a,sourcePosition:d,targetX:o,targetY:c,targetPosition:f}),A=e.isInternal?void 0:s;return n.jsx(Ja,{id:A,path:M,labelX:S,labelY:z,label:p,labelStyle:y,labelShowBg:g,labelBgStyle:m,labelBgPadding:x,labelBgBorderRadius:j,style:w,markerEnd:E,markerStart:C,interactionWidth:b})})}const d3=n1({isInternal:!1}),r1=n1({isInternal:!0});d3.displayName="SimpleBezierEdge";r1.displayName="SimpleBezierEdgeInternal";function s1(e){return k.memo(({id:s,sourceX:i,sourceY:a,targetX:o,targetY:c,label:d,labelStyle:f,labelShowBg:p,labelBgStyle:y,labelBgPadding:g,labelBgBorderRadius:m,style:x,sourcePosition:j=we.Bottom,targetPosition:w=we.Top,markerEnd:E,markerStart:C,pathOptions:b,interactionWidth:M})=>{const[S,z,A]=Pd({sourceX:i,sourceY:a,sourcePosition:j,targetX:o,targetY:c,targetPosition:w,borderRadius:b==null?void 0:b.borderRadius,offset:b==null?void 0:b.offset,stepPosition:b==null?void 0:b.stepPosition}),I=e.isInternal?void 0:s;return n.jsx(Ja,{id:I,path:S,labelX:z,labelY:A,label:d,labelStyle:f,labelShowBg:p,labelBgStyle:y,labelBgPadding:g,labelBgBorderRadius:m,style:x,markerEnd:E,markerStart:C,interactionWidth:M})})}const i1=s1({isInternal:!1}),l1=s1({isInternal:!0});i1.displayName="SmoothStepEdge";l1.displayName="SmoothStepEdgeInternal";function o1(e){return k.memo(({id:s,...i})=>{var o;const a=e.isInternal?void 0:s;return n.jsx(i1,{...i,id:a,pathOptions:k.useMemo(()=>{var c;return{borderRadius:0,offset:(c=i.pathOptions)==null?void 0:c.offset}},[(o=i.pathOptions)==null?void 0:o.offset])})})}const f3=o1({isInternal:!1}),a1=o1({isInternal:!0});f3.displayName="StepEdge";a1.displayName="StepEdgeInternal";function c1(e){return k.memo(({id:s,sourceX:i,sourceY:a,targetX:o,targetY:c,label:d,labelStyle:f,labelShowBg:p,labelBgStyle:y,labelBgPadding:g,labelBgBorderRadius:m,style:x,markerEnd:j,markerStart:w,interactionWidth:E})=>{const[C,b,M]=Ng({sourceX:i,sourceY:a,targetX:o,targetY:c}),S=e.isInternal?void 0:s;return n.jsx(Ja,{id:S,path:C,labelX:b,labelY:M,label:d,labelStyle:f,labelShowBg:p,labelBgStyle:y,labelBgPadding:g,labelBgBorderRadius:m,style:x,markerEnd:j,markerStart:w,interactionWidth:E})})}const h3=c1({isInternal:!1}),u1=c1({isInternal:!0});h3.displayName="StraightEdge";u1.displayName="StraightEdgeInternal";function d1(e){return k.memo(({id:s,sourceX:i,sourceY:a,targetX:o,targetY:c,sourcePosition:d=we.Bottom,targetPosition:f=we.Top,label:p,labelStyle:y,labelShowBg:g,labelBgStyle:m,labelBgPadding:x,labelBgBorderRadius:j,style:w,markerEnd:E,markerStart:C,pathOptions:b,interactionWidth:M})=>{const[S,z,A]=wg({sourceX:i,sourceY:a,sourcePosition:d,targetX:o,targetY:c,targetPosition:f,curvature:b==null?void 0:b.curvature}),I=e.isInternal?void 0:s;return n.jsx(Ja,{id:I,path:S,labelX:z,labelY:A,label:p,labelStyle:y,labelShowBg:g,labelBgStyle:m,labelBgPadding:x,labelBgBorderRadius:j,style:w,markerEnd:E,markerStart:C,interactionWidth:M})})}const p3=d1({isInternal:!1}),f1=d1({isInternal:!0});p3.displayName="BezierEdge";f1.displayName="BezierEdgeInternal";const d0={default:f1,straight:u1,step:a1,smoothstep:l1,simplebezier:r1},f0={sourceX:null,sourceY:null,targetX:null,targetY:null,sourcePosition:null,targetPosition:null,zIndex:void 0},m3=(e,s,i)=>i===we.Left?e-s:i===we.Right?e+s:e,x3=(e,s,i)=>i===we.Top?e-s:i===we.Bottom?e+s:e,h0="react-flow__edgeupdater";function p0({position:e,centerX:s,centerY:i,radius:a=10,onMouseDown:o,onMouseEnter:c,onMouseOut:d,type:f}){return n.jsx("circle",{onMouseDown:o,onMouseEnter:c,onMouseOut:d,className:et([h0,`${h0}-${f}`]),cx:m3(s,a,e),cy:x3(i,a,e),r:a,stroke:"transparent",fill:"transparent"})}function g3({isReconnectable:e,reconnectRadius:s,edge:i,sourceX:a,sourceY:o,targetX:c,targetY:d,sourcePosition:f,targetPosition:p,onReconnect:y,onReconnectStart:g,onReconnectEnd:m,setReconnecting:x,setUpdateHover:j}){const w=Ve(),E=(z,A)=>{if(z.button!==0)return;const{autoPanOnConnect:I,domNode:O,connectionMode:R,connectionRadius:V,lib:te,onConnectStart:G,cancelConnection:ne,nodeLookup:Z,rfId:P,panBy:W,updateConnection:q}=w.getState(),U=A.type==="target",F=(_,L)=>{x(!1),m==null||m(_,i,A.type,L)},D=_=>y==null?void 0:y(i,_),H=(_,L)=>{x(!0),g==null||g(z,i,A.type),G==null||G(_,L)};Ld.onPointerDown(z.nativeEvent,{autoPanOnConnect:I,connectionMode:R,connectionRadius:V,domNode:O,handleId:A.id,nodeId:A.nodeId,nodeLookup:Z,isTarget:U,edgeUpdaterType:A.type,lib:te,flowId:P,cancelConnection:ne,panBy:W,isValidConnection:(..._)=>{var L,J;return((J=(L=w.getState()).isValidConnection)==null?void 0:J.call(L,..._))??!0},onConnect:D,onConnectStart:H,onConnectEnd:(..._)=>{var L,J;return(J=(L=w.getState()).onConnectEnd)==null?void 0:J.call(L,..._)},onReconnectEnd:F,updateConnection:q,getTransform:()=>w.getState().transform,getFromHandle:()=>w.getState().connection.fromHandle,dragThreshold:w.getState().connectionDragThreshold,handleDomNode:z.currentTarget})},C=z=>E(z,{nodeId:i.target,id:i.targetHandle??null,type:"target"}),b=z=>E(z,{nodeId:i.source,id:i.sourceHandle??null,type:"source"}),M=()=>j(!0),S=()=>j(!1);return n.jsxs(n.Fragment,{children:[(e===!0||e==="source")&&n.jsx(p0,{position:f,centerX:a,centerY:o,radius:s,onMouseDown:C,onMouseEnter:M,onMouseOut:S,type:"source"}),(e===!0||e==="target")&&n.jsx(p0,{position:p,centerX:c,centerY:d,radius:s,onMouseDown:b,onMouseEnter:M,onMouseOut:S,type:"target"})]})}function y3({id:e,edgesFocusable:s,edgesReconnectable:i,elementsSelectable:a,onClick:o,onDoubleClick:c,onContextMenu:d,onMouseEnter:f,onMouseMove:p,onMouseLeave:y,reconnectRadius:g,onReconnect:m,onReconnectStart:x,onReconnectEnd:j,rfId:w,edgeTypes:E,noPanClassName:C,onError:b,disableKeyboardA11y:M}){let S=Te(je=>je.edgeLookup.get(e));const z=Te(je=>je.defaultEdgeOptions);S=z?{...z,...S}:S;let A=S.type||"default",I=(E==null?void 0:E[A])||d0[A];I===void 0&&(b==null||b("011",hn.error011(A)),A="default",I=(E==null?void 0:E.default)||d0.default);const O=!!(S.focusable||s&&typeof S.focusable>"u"),R=typeof m<"u"&&(S.reconnectable||i&&typeof S.reconnectable>"u"),V=!!(S.selectable||a&&typeof S.selectable>"u"),te=k.useRef(null),[G,ne]=k.useState(!1),[Z,P]=k.useState(!1),W=Ve(),{zIndex:q=S.zIndex,sourceX:U,sourceY:F,targetX:D,targetY:H,sourcePosition:_,targetPosition:L}=Te(k.useCallback(je=>{const Ne=je.nodeLookup.get(S.source),Ce=je.nodeLookup.get(S.target);if(!Ne||!Ce)return f0;const _e=o4({id:e,sourceNode:Ne,targetNode:Ce,sourceHandle:S.sourceHandle||null,targetHandle:S.targetHandle||null,connectionMode:je.connectionMode,onError:b}),ze=JS({selected:S.selected,zIndex:S.zIndex,sourceNode:Ne,targetNode:Ce,elevateOnSelect:je.elevateEdgesOnSelect,zIndexMode:je.zIndexMode});return{..._e||f0,zIndex:ze}},[S.source,S.target,S.sourceHandle,S.targetHandle,S.selected,S.zIndex,b]),Qe),J=k.useMemo(()=>S.markerStart?`url('#${Rd(S.markerStart,w)}')`:void 0,[S.markerStart,w]),ee=k.useMemo(()=>S.markerEnd?`url('#${Rd(S.markerEnd,w)}')`:void 0,[S.markerEnd,w]);if(S.hidden||U===null||F===null||D===null||H===null)return null;const oe=je=>{var ze;const{addSelectedEdges:Ne,unselectNodesAndEdges:Ce,multiSelectionActive:_e}=W.getState();V&&(W.setState({nodesSelectionActive:!1}),S.selected&&_e?(Ce({nodes:[],edges:[S]}),(ze=te.current)==null||ze.blur()):Ne([e])),o&&o(je,S)},de=c?je=>{c(je,{...S})}:void 0,he=d?je=>{d(je,{...S})}:void 0,Q=f?je=>{f(je,{...S})}:void 0,ce=p?je=>{p(je,{...S})}:void 0,xe=y?je=>{y(je,{...S})}:void 0,ke=je=>{var Ne;if(!M&&ig.includes(je.key)&&V){const{unselectNodesAndEdges:Ce,addSelectedEdges:_e}=W.getState();je.key==="Escape"?((Ne=te.current)==null||Ne.blur(),Ce({edges:[S]})):_e([e])}};return n.jsx("svg",{style:{zIndex:q},children:n.jsxs("g",{className:et(["react-flow__edge",`react-flow__edge-${A}`,S.className,C,{selected:S.selected,animated:S.animated,inactive:!V&&!o,updating:G,selectable:V}]),onClick:oe,onDoubleClick:de,onContextMenu:he,onMouseEnter:Q,onMouseMove:ce,onMouseLeave:xe,onKeyDown:O?ke:void 0,tabIndex:O?0:void 0,role:S.ariaRole??(O?"group":"img"),"aria-roledescription":"edge","data-id":e,"data-testid":`rf__edge-${e}`,"aria-label":S.ariaLabel===null?void 0:S.ariaLabel||`Edge from ${S.source} to ${S.target}`,"aria-describedby":O?`${Dg}-${w}`:void 0,ref:te,...S.domAttributes,children:[!Z&&n.jsx(I,{id:e,source:S.source,target:S.target,type:S.type,selected:S.selected,animated:S.animated,selectable:V,deletable:S.deletable??!0,label:S.label,labelStyle:S.labelStyle,labelShowBg:S.labelShowBg,labelBgStyle:S.labelBgStyle,labelBgPadding:S.labelBgPadding,labelBgBorderRadius:S.labelBgBorderRadius,sourceX:U,sourceY:F,targetX:D,targetY:H,sourcePosition:_,targetPosition:L,data:S.data,style:S.style,sourceHandleId:S.sourceHandle,targetHandleId:S.targetHandle,markerStart:J,markerEnd:ee,pathOptions:"pathOptions"in S?S.pathOptions:void 0,interactionWidth:S.interactionWidth}),R&&n.jsx(g3,{edge:S,isReconnectable:R,reconnectRadius:g,onReconnect:m,onReconnectStart:x,onReconnectEnd:j,sourceX:U,sourceY:F,targetX:D,targetY:H,sourcePosition:_,targetPosition:L,setUpdateHover:ne,setReconnecting:P})]})})}var v3=k.memo(y3);const j3=e=>({edgesFocusable:e.edgesFocusable,edgesReconnectable:e.edgesReconnectable,elementsSelectable:e.elementsSelectable,connectionMode:e.connectionMode,onError:e.onError});function h1({defaultMarkerColor:e,onlyRenderVisibleElements:s,rfId:i,edgeTypes:a,noPanClassName:o,onReconnect:c,onEdgeContextMenu:d,onEdgeMouseEnter:f,onEdgeMouseMove:p,onEdgeMouseLeave:y,onEdgeClick:g,reconnectRadius:m,onEdgeDoubleClick:x,onReconnectStart:j,onReconnectEnd:w,disableKeyboardA11y:E}){const{edgesFocusable:C,edgesReconnectable:b,elementsSelectable:M,onError:S}=Te(j3,Qe),z=s3(s);return n.jsxs("div",{className:"react-flow__edges",children:[n.jsx(c3,{defaultColor:e,rfId:i}),z.map(A=>n.jsx(v3,{id:A,edgesFocusable:C,edgesReconnectable:b,elementsSelectable:M,noPanClassName:o,onReconnect:c,onContextMenu:d,onMouseEnter:f,onMouseMove:p,onMouseLeave:y,onClick:g,reconnectRadius:m,onDoubleClick:x,onReconnectStart:j,onReconnectEnd:w,rfId:i,onError:S,edgeTypes:a,disableKeyboardA11y:E},A))]})}h1.displayName="EdgeRenderer";const w3=k.memo(h1),m0=e=>`translate(${e[0]}px,${e[1]}px) scale(${e[2]})`;function k3({children:e}){const s=Ve(),i=k.useRef(null),[a]=k.useState(()=>s.getState().transform);return qg(()=>{let o=null;const c=()=>{const d=s.getState().transform;o&&d[0]===o[0]&&d[1]===o[1]&&d[2]===o[2]||(o=d,i.current&&(i.current.style.transform=m0(d)))};return c(),s.subscribe(c)},[s]),n.jsx("div",{ref:i,className:"react-flow__viewport xyflow__viewport react-flow__container",style:{transform:m0(a)},children:e})}function N3(e){const s=Ga(),i=k.useRef(!1);k.useEffect(()=>{!i.current&&s.viewportInitialized&&e&&(setTimeout(()=>e(s),1),i.current=!0)},[e,s.viewportInitialized])}const S3=e=>{var s;return(s=e.panZoom)==null?void 0:s.syncViewport};function b3(e){const s=Te(S3),i=Ve();return k.useEffect(()=>{e&&(s==null||s(e),i.setState({transform:[e.x,e.y,e.zoom]}))},[e,s]),null}function C3(e){return e.connection.inProgress?{...e.connection,to:Cl(e.connection.to,e.transform)}:{...e.connection}}function E3(e){return C3}function _3(e){const s=E3();return Te(s,Qe)}const M3=e=>({nodesConnectable:e.nodesConnectable,isValid:e.connection.isValid,inProgress:e.connection.inProgress,width:e.width,height:e.height});function z3({containerStyle:e,style:s,type:i,component:a}){const{nodesConnectable:o,width:c,height:d,isValid:f,inProgress:p}=Te(M3,Qe);return!(c&&o&&p)?null:n.jsx("svg",{style:e,width:c,height:d,className:"react-flow__connectionline react-flow__container",children:n.jsx("g",{className:et(["react-flow__connection",xg(f)]),children:n.jsx(p1,{style:s,type:i,CustomComponent:a,isValid:f})})})}const p1=({style:e,type:s=vr.Bezier,CustomComponent:i,isValid:a})=>{const{inProgress:o,from:c,fromNode:d,fromHandle:f,fromPosition:p,to:y,toNode:g,toHandle:m,toPosition:x,pointer:j}=_3();if(!o)return;if(i)return n.jsx(i,{connectionLineType:s,connectionLineStyle:e,fromNode:d,fromHandle:f,fromX:c.x,fromY:c.y,toX:y.x,toY:y.y,fromPosition:p,toPosition:x,connectionStatus:xg(a),toNode:g,toHandle:m,pointer:j});let w="";const E={sourceX:c.x,sourceY:c.y,sourcePosition:p,targetX:y.x,targetY:y.y,targetPosition:x};switch(s){case vr.Bezier:[w]=wg(E);break;case vr.SimpleBezier:[w]=t1(E);break;case vr.Step:[w]=Pd({...E,borderRadius:0});break;case vr.SmoothStep:[w]=Pd(E);break;default:[w]=Ng(E)}return n.jsx("path",{d:w,fill:"none",className:"react-flow__connection-path",style:e})};p1.displayName="ConnectionLine";const P3={};function x0(e=P3){k.useRef(e),Ve(),k.useEffect(()=>{},[e])}function R3(){Ve(),k.useRef(!1),k.useEffect(()=>{},[])}function m1({nodeTypes:e,edgeTypes:s,onInit:i,onNodeClick:a,onEdgeClick:o,onNodeDoubleClick:c,onEdgeDoubleClick:d,onNodeMouseEnter:f,onNodeMouseMove:p,onNodeMouseLeave:y,onNodeContextMenu:g,onSelectionContextMenu:m,onSelectionStart:x,onSelectionEnd:j,connectionLineType:w,connectionLineStyle:E,connectionLineComponent:C,connectionLineContainerStyle:b,selectionKeyCode:M,selectionOnDrag:S,selectionMode:z,multiSelectionKeyCode:A,panActivationKeyCode:I,zoomActivationKeyCode:O,deleteKeyCode:R,onlyRenderVisibleElements:V,elementsSelectable:te,defaultViewport:G,translateExtent:ne,minZoom:Z,maxZoom:P,preventScrolling:W,defaultMarkerColor:q,zoomOnScroll:U,zoomOnPinch:F,panOnScroll:D,panOnScrollSpeed:H,panOnScrollMode:_,zoomOnDoubleClick:L,panOnDrag:J,autoPanOnSelection:ee,onPaneClick:oe,onPaneMouseEnter:de,onPaneMouseMove:he,onPaneMouseLeave:Q,onPaneScroll:ce,onPaneContextMenu:xe,paneClickDistance:ke,nodeClickDistance:je,onEdgeContextMenu:Ne,onEdgeMouseEnter:Ce,onEdgeMouseMove:_e,onEdgeMouseLeave:ze,reconnectRadius:$e,onReconnect:gt,onReconnectStart:wt,onReconnectEnd:ut,noDragClassName:dt,noWheelClassName:_n,noPanClassName:gn,disableKeyboardA11y:yn,nodeExtent:kt,rfId:Ot,viewport:zt,onViewportChange:Bt,nodesDraggable:rs}){return x0(e),x0(s),R3(),N3(i),b3(zt),n.jsx(Yb,{onPaneClick:oe,onPaneMouseEnter:de,onPaneMouseMove:he,onPaneMouseLeave:Q,onPaneContextMenu:xe,onPaneScroll:ce,paneClickDistance:ke,deleteKeyCode:R,selectionKeyCode:M,selectionOnDrag:S,selectionMode:z,onSelectionStart:x,onSelectionEnd:j,multiSelectionKeyCode:A,panActivationKeyCode:I,zoomActivationKeyCode:O,elementsSelectable:te,zoomOnScroll:U,zoomOnPinch:F,zoomOnDoubleClick:L,panOnScroll:D,panOnScrollSpeed:H,panOnScrollMode:_,panOnDrag:J,autoPanOnSelection:ee,defaultViewport:G,translateExtent:ne,minZoom:Z,maxZoom:P,onSelectionContextMenu:m,preventScrolling:W,noDragClassName:dt,noWheelClassName:_n,noPanClassName:gn,disableKeyboardA11y:yn,onViewportChange:Bt,isControlledViewport:!!zt,children:n.jsxs(k3,{children:[n.jsx(w3,{edgeTypes:s,onEdgeClick:o,onEdgeDoubleClick:d,onReconnect:gt,onReconnectStart:wt,onReconnectEnd:ut,onlyRenderVisibleElements:V,onEdgeContextMenu:Ne,onEdgeMouseEnter:Ce,onEdgeMouseMove:_e,onEdgeMouseLeave:ze,reconnectRadius:$e,defaultMarkerColor:q,noPanClassName:gn,disableKeyboardA11y:yn,rfId:Ot}),n.jsx(z3,{style:E,type:w,component:C,containerStyle:b}),n.jsx("div",{className:"react-flow__edgelabel-renderer"}),n.jsx(r3,{nodeTypes:e,onNodeClick:a,onNodeDoubleClick:c,onNodeMouseEnter:f,onNodeMouseMove:p,onNodeMouseLeave:y,onNodeContextMenu:g,nodeClickDistance:je,onlyRenderVisibleElements:V,noPanClassName:gn,noDragClassName:dt,disableKeyboardA11y:yn,nodeExtent:kt,rfId:Ot,nodesDraggable:rs}),n.jsx("div",{className:"react-flow__viewport-portal"})]})})}m1.displayName="GraphView";const T3=k.memo(m1),L3=hg(),g0=({nodes:e,edges:s,defaultNodes:i,defaultEdges:a,width:o,height:c,fitView:d,fitViewOptions:f,minZoom:p=.5,maxZoom:y=2,nodeOrigin:g,nodeExtent:m,zIndexMode:x="basic"}={})=>{const j=new Map,w=new Map,E=new Map,C=new Map,b=a??s??[],M=i??e??[],S=g??[0,0],z=m??al;Cg(E,C,b);const{nodesInitialized:A}=Td(M,j,w,{nodeOrigin:S,nodeExtent:z,zIndexMode:x});let I=[0,0,1];if(d&&o&&c){const O=Sl(j,{filter:G=>!!((G.width||G.initialWidth)&&(G.height||G.initialHeight))}),{x:R,y:V,zoom:te}=mf(O,o,c,p,y,(f==null?void 0:f.padding)??.1);I=[R,V,te]}return{rfId:"1",width:o??0,height:c??0,transform:I,nodes:M,nodesInitialized:A,nodeLookup:j,parentLookup:w,edges:b,edgeLookup:C,connectionLookup:E,onNodesChange:null,onEdgesChange:null,hasDefaultNodes:i!==void 0,hasDefaultEdges:a!==void 0,panZoom:null,minZoom:p,maxZoom:y,translateExtent:al,nodeExtent:z,nodesSelectionActive:!1,userSelectionActive:!1,userSelectionRect:null,connectionMode:Ys.Strict,domNode:null,paneDragging:!1,noPanClassName:"nopan",nodeOrigin:S,nodeDragThreshold:1,connectionDragThreshold:1,snapGrid:[15,15],snapToGrid:!1,nodesDraggable:!0,nodesConnectable:!0,nodesFocusable:!0,edgesFocusable:!0,edgesReconnectable:!0,elementsSelectable:!0,elevateNodesOnSelect:!0,elevateEdgesOnSelect:!0,selectNodesOnDrag:!0,multiSelectionActive:!1,fitViewQueued:d??!1,fitViewOptions:f,fitViewResolver:null,connection:{...og},connectionClickStartHandle:null,connectOnClick:!0,ariaLiveMessage:"",autoPanOnConnect:!0,autoPanOnNodeDrag:!0,autoPanOnNodeFocus:!0,autoPanSpeed:15,connectionRadius:20,onError:L3,isValidConnection:void 0,onSelectionChangeHandlers:[],lib:"react",debug:!1,ariaLabelConfig:lg,zIndexMode:x,defaultEdgeOptions:void 0,onNodesChangeMiddlewareMap:new Map,onEdgesChangeMiddlewareMap:new Map,onNodesDelete:void 0,onEdgesDelete:void 0,onDelete:void 0,onBeforeDelete:void 0,onViewportChangeStart:void 0,onViewportChange:void 0,onViewportChangeEnd:void 0,onNodeDragStart:void 0,onNodeDrag:void 0,onNodeDragStop:void 0,onSelectionDragStart:void 0,onSelectionDrag:void 0,onSelectionDragStop:void 0,onMoveStart:void 0,onMove:void 0,onMoveEnd:void 0,onConnect:void 0,onConnectStart:void 0,onConnectEnd:void 0,onClickConnectStart:void 0,onClickConnectEnd:void 0}},A3=({nodes:e,edges:s,defaultNodes:i,defaultEdges:a,width:o,height:c,fitView:d,fitViewOptions:f,minZoom:p,maxZoom:y,nodeOrigin:g,nodeExtent:m,zIndexMode:x})=>K4((j,w)=>{async function E(){const{nodeLookup:C,panZoom:b,fitViewOptions:M,fitViewResolver:S,width:z,height:A,minZoom:I,maxZoom:O}=w();b&&(await US({nodes:C,width:z,height:A,panZoom:b,minZoom:I,maxZoom:O},M),S==null||S.resolve(!0),j({fitViewResolver:null}))}return{...g0({nodes:e,edges:s,width:o,height:c,fitView:d,fitViewOptions:f,minZoom:p,maxZoom:y,nodeOrigin:g,nodeExtent:m,defaultNodes:i,defaultEdges:a,zIndexMode:x}),setNodes:C=>{const{nodeLookup:b,parentLookup:M,nodeOrigin:S,nodeExtent:z,elevateNodesOnSelect:A,fitViewQueued:I,zIndexMode:O,nodesSelectionActive:R}=w(),{nodesInitialized:V,hasSelectedNodes:te}=Td(C,b,M,{nodeOrigin:S,nodeExtent:z,elevateNodesOnSelect:A,checkEquality:!0,zIndexMode:O}),G=R&&te;I&&V?(E(),j({nodes:C,nodesInitialized:V,fitViewQueued:!1,fitViewOptions:void 0,nodesSelectionActive:G})):j({nodes:C,nodesInitialized:V,nodesSelectionActive:G})},setEdges:C=>{const{connectionLookup:b,edgeLookup:M}=w();Cg(b,M,C),j({edges:C})},setDefaultNodesAndEdges:(C,b)=>{if(C){const{setNodes:M}=w();M(C),j({hasDefaultNodes:!0})}if(b){const{setEdges:M}=w();M(b),j({hasDefaultEdges:!0})}},updateNodeInternals:C=>{const{triggerNodeChanges:b,nodeLookup:M,parentLookup:S,domNode:z,nodeOrigin:A,nodeExtent:I,debug:O,fitViewQueued:R,zIndexMode:V}=w(),{changes:te,updatedInternals:G}=m4(C,M,S,z,A,I,V);G&&(d4(M,S,{nodeOrigin:A,nodeExtent:I,zIndexMode:V}),R?(E(),j({fitViewQueued:!1,fitViewOptions:void 0})):j({}),(te==null?void 0:te.length)>0&&(O&&console.log("React Flow: trigger node changes",te),b==null||b(te)))},updateNodePositions:(C,b=!1)=>{const M=[];let S=[];const{nodeLookup:z,triggerNodeChanges:A,connection:I,updateConnection:O,onNodesChangeMiddlewareMap:R}=w();for(const[V,te]of C){const G=z.get(V),ne=!!(G!=null&&G.expandParent&&(G!=null&&G.parentId)&&(te!=null&&te.position)),Z={id:V,type:"position",position:ne?{x:Math.max(0,te.position.x),y:Math.max(0,te.position.y)}:te.position,dragging:b};if(G&&I.inProgress&&I.fromNode.id===G.id){const P=ts(G,I.fromHandle,we.Left,!0);O({...I,from:P})}ne&&G.parentId&&M.push({id:V,parentId:G.parentId,rect:{...te.internals.positionAbsolute,width:te.measured.width??0,height:te.measured.height??0}}),S.push(Z)}if(M.length>0){const{parentLookup:V,nodeOrigin:te}=w(),G=wf(M,z,V,te);S.push(...G)}for(const V of R.values())S=V(S);A(S)},triggerNodeChanges:C=>{const{onNodesChange:b,setNodes:M,nodes:S,hasDefaultNodes:z,debug:A}=w();if(C!=null&&C.length){if(z){const I=Og(C,S);M(I)}A&&console.log("React Flow: trigger node changes",C),b==null||b(C)}},triggerEdgeChanges:C=>{const{onEdgesChange:b,setEdges:M,edges:S,hasDefaultEdges:z,debug:A}=w();if(C!=null&&C.length){if(z){const I=Bg(C,S);M(I)}A&&console.log("React Flow: trigger edge changes",C),b==null||b(C)}},addSelectedNodes:C=>{const{multiSelectionActive:b,edgeLookup:M,nodeLookup:S,triggerNodeChanges:z,triggerEdgeChanges:A}=w();if(b){const I=C.map(O=>Or(O,!0));z(I);return}z(Ls(S,new Set([...C]),!0)),A(Ls(M))},addSelectedEdges:C=>{const{multiSelectionActive:b,edgeLookup:M,nodeLookup:S,triggerNodeChanges:z,triggerEdgeChanges:A}=w();if(b){const I=C.map(O=>Or(O,!0));A(I);return}A(Ls(M,new Set([...C]))),z(Ls(S,new Set,!0))},unselectNodesAndEdges:({nodes:C,edges:b}={})=>{const{edges:M,nodes:S,nodeLookup:z,triggerNodeChanges:A,triggerEdgeChanges:I}=w(),O=C||S,R=b||M,V=[];for(const G of O){if(!G.selected)continue;const ne=z.get(G.id);ne&&(ne.selected=!1),V.push(Or(G.id,!1))}const te=[];for(const G of R)G.selected&&te.push(Or(G.id,!1));A(V),I(te)},setMinZoom:C=>{const{panZoom:b,maxZoom:M}=w();b==null||b.setScaleExtent([C,M]),j({minZoom:C})},setMaxZoom:C=>{const{panZoom:b,minZoom:M}=w();b==null||b.setScaleExtent([M,C]),j({maxZoom:C})},setTranslateExtent:C=>{var b;(b=w().panZoom)==null||b.setTranslateExtent(C),j({translateExtent:C})},resetSelectedElements:()=>{const{edges:C,nodes:b,triggerNodeChanges:M,triggerEdgeChanges:S,elementsSelectable:z}=w();if(!z)return;const A=b.reduce((O,R)=>R.selected?[...O,Or(R.id,!1)]:O,[]),I=C.reduce((O,R)=>R.selected?[...O,Or(R.id,!1)]:O,[]);M(A),S(I)},setNodeExtent:C=>{const{nodes:b,nodeLookup:M,parentLookup:S,nodeOrigin:z,elevateNodesOnSelect:A,nodeExtent:I,zIndexMode:O}=w();C[0][0]===I[0][0]&&C[0][1]===I[0][1]&&C[1][0]===I[1][0]&&C[1][1]===I[1][1]||(Td(b,M,S,{nodeOrigin:z,nodeExtent:C,elevateNodesOnSelect:A,checkEquality:!1,zIndexMode:O}),j({nodeExtent:C}))},panBy:C=>{const{transform:b,width:M,height:S,panZoom:z,translateExtent:A}=w();return x4({delta:C,panZoom:z,transform:b,translateExtent:A,width:M,height:S})},setCenter:async(C,b,M)=>{const{width:S,height:z,maxZoom:A,panZoom:I}=w();if(!I)return!1;const O=typeof(M==null?void 0:M.zoom)<"u"?M.zoom:A;return await I.setViewport({x:S/2-C*O,y:z/2-b*O,zoom:O},{duration:M==null?void 0:M.duration,ease:M==null?void 0:M.ease,interpolate:M==null?void 0:M.interpolate}),!0},cancelConnection:()=>{j({connection:{...og}})},updateConnection:C=>{j({connection:C})},reset:()=>j({...g0()})}},Object.is);function x1({initialNodes:e,initialEdges:s,defaultNodes:i,defaultEdges:a,initialWidth:o,initialHeight:c,initialMinZoom:d,initialMaxZoom:f,initialFitViewOptions:p,fitView:y,nodeOrigin:g,nodeExtent:m,zIndexMode:x,children:j}){const[w]=k.useState(()=>A3({nodes:e,edges:s,defaultNodes:i,defaultEdges:a,width:o,height:c,fitView:y,minZoom:d,maxZoom:f,fitViewOptions:p,nodeOrigin:g,nodeExtent:m,zIndexMode:x}));return n.jsx(G4,{value:w,children:n.jsx(jb,{children:n.jsx(Ab,{children:j})})})}function I3({children:e,nodes:s,edges:i,defaultNodes:a,defaultEdges:o,width:c,height:d,fitView:f,fitViewOptions:p,minZoom:y,maxZoom:g,nodeOrigin:m,nodeExtent:x,zIndexMode:j}){return k.useContext(Ka)?n.jsx(n.Fragment,{children:e}):n.jsx(x1,{initialNodes:s,initialEdges:i,defaultNodes:a,defaultEdges:o,initialWidth:c,initialHeight:d,fitView:f,initialFitViewOptions:p,initialMinZoom:y,initialMaxZoom:g,nodeOrigin:m,nodeExtent:x,zIndexMode:j,children:e})}const $3={width:"100%",height:"100%",overflow:"hidden",position:"relative",zIndex:0};function D3({nodes:e,edges:s,defaultNodes:i,defaultEdges:a,className:o,nodeTypes:c,edgeTypes:d,onNodeClick:f,onEdgeClick:p,onInit:y,onMove:g,onMoveStart:m,onMoveEnd:x,onConnect:j,onConnectStart:w,onConnectEnd:E,onClickConnectStart:C,onClickConnectEnd:b,onNodeMouseEnter:M,onNodeMouseMove:S,onNodeMouseLeave:z,onNodeContextMenu:A,onNodeDoubleClick:I,onNodeDragStart:O,onNodeDrag:R,onNodeDragStop:V,onNodesDelete:te,onEdgesDelete:G,onDelete:ne,onSelectionChange:Z,onSelectionDragStart:P,onSelectionDrag:W,onSelectionDragStop:q,onSelectionContextMenu:U,onSelectionStart:F,onSelectionEnd:D,onBeforeDelete:H,connectionMode:_,connectionLineType:L=vr.Bezier,connectionLineStyle:J,connectionLineComponent:ee,connectionLineContainerStyle:oe,deleteKeyCode:de="Backspace",selectionKeyCode:he="Shift",selectionOnDrag:Q=!1,selectionMode:ce=cl.Full,panActivationKeyCode:xe="Space",multiSelectionKeyCode:ke=dl()?"Meta":"Control",zoomActivationKeyCode:je=dl()?"Meta":"Control",snapToGrid:Ne,snapGrid:Ce,onlyRenderVisibleElements:_e=!1,selectNodesOnDrag:ze,nodesDraggable:$e,autoPanOnNodeFocus:gt,nodesConnectable:wt,nodesFocusable:ut,nodeOrigin:dt=Fg,edgesFocusable:_n,edgesReconnectable:gn,elementsSelectable:yn=!0,defaultViewport:kt=ub,minZoom:Ot=.5,maxZoom:zt=2,translateExtent:Bt=al,preventScrolling:rs=!0,nodeExtent:Mn,defaultMarkerColor:wr="#b1b1b7",zoomOnScroll:ec=!0,zoomOnPinch:El=!0,panOnScroll:_l=!1,panOnScrollSpeed:tc=.5,panOnScrollMode:ni=Ur.Free,zoomOnDoubleClick:ri=!0,panOnDrag:si=!0,onPaneClick:ii,onPaneMouseEnter:li,onPaneMouseMove:Qn,onPaneMouseLeave:Kn,onPaneScroll:Ml,onPaneContextMenu:zl,paneClickDistance:Pl=1,nodeClickDistance:Rl=0,children:Tl,onReconnect:oi,onReconnectStart:Ll,onReconnectEnd:kr,onEdgeContextMenu:ai,onEdgeDoubleClick:Nr,onEdgeMouseEnter:nc,onEdgeMouseMove:Sr,onEdgeMouseLeave:ss,reconnectRadius:is=10,onNodesChange:ci,onEdgesChange:rc,noDragClassName:sc="nodrag",noWheelClassName:ic="nowheel",noPanClassName:vn="nopan",fitView:ui,fitViewOptions:di,connectOnClick:lc,attributionPosition:Al,proOptions:Il,defaultEdgeOptions:$l,elevateNodesOnSelect:Dl=!0,elevateEdgesOnSelect:oc=!1,disableKeyboardA11y:Fl=!1,autoPanOnConnect:Ue,autoPanOnNodeDrag:ac,autoPanOnSelection:fi=!0,autoPanSpeed:Hl,connectionRadius:ls,isValidConnection:cc,onError:Ol,style:os,id:Pt,nodeDragThreshold:uc,connectionDragThreshold:Rt,viewport:dc,onViewportChange:fc,width:hc,height:as,colorMode:cs="light",debug:br,onScroll:zn,ariaLabelConfig:pc,zIndexMode:Bl="basic",...hi},Vl){const Cr=Pt||"1",Er=pb(cs),mc=k.useCallback(us=>{us.currentTarget.scrollTo({top:0,left:0,behavior:"instant"}),zn==null||zn(us)},[zn]);return n.jsx("div",{"data-testid":"rf__wrapper",...hi,onScroll:mc,style:{...os,...$3},ref:Vl,className:et(["react-flow",o,Er]),id:Pt,role:"application",children:n.jsxs(I3,{nodes:e,edges:s,width:hc,height:as,fitView:ui,fitViewOptions:di,minZoom:Ot,maxZoom:zt,nodeOrigin:dt,nodeExtent:Mn,zIndexMode:Bl,children:[n.jsx(hb,{nodes:e,edges:s,defaultNodes:i,defaultEdges:a,onConnect:j,onConnectStart:w,onConnectEnd:E,onClickConnectStart:C,onClickConnectEnd:b,nodesDraggable:$e,autoPanOnNodeFocus:gt,nodesConnectable:wt,nodesFocusable:ut,edgesFocusable:_n,edgesReconnectable:gn,elementsSelectable:yn,elevateNodesOnSelect:Dl,elevateEdgesOnSelect:oc,minZoom:Ot,maxZoom:zt,nodeExtent:Mn,onNodesChange:ci,onEdgesChange:rc,snapToGrid:Ne,snapGrid:Ce,connectionMode:_,translateExtent:Bt,connectOnClick:lc,defaultEdgeOptions:$l,fitView:ui,fitViewOptions:di,onNodesDelete:te,onEdgesDelete:G,onDelete:ne,onNodeDragStart:O,onNodeDrag:R,onNodeDragStop:V,onSelectionDrag:W,onSelectionDragStart:P,onSelectionDragStop:q,onMove:g,onMoveStart:m,onMoveEnd:x,noPanClassName:vn,nodeOrigin:dt,rfId:Cr,autoPanOnConnect:Ue,autoPanOnNodeDrag:ac,autoPanSpeed:Hl,onError:Ol,connectionRadius:ls,isValidConnection:cc,selectNodesOnDrag:ze,nodeDragThreshold:uc,connectionDragThreshold:Rt,onBeforeDelete:H,debug:br,ariaLabelConfig:pc,zIndexMode:Bl}),n.jsx(T3,{onInit:y,onNodeClick:f,onEdgeClick:p,onNodeMouseEnter:M,onNodeMouseMove:S,onNodeMouseLeave:z,onNodeContextMenu:A,onNodeDoubleClick:I,nodeTypes:c,edgeTypes:d,connectionLineType:L,connectionLineStyle:J,connectionLineComponent:ee,connectionLineContainerStyle:oe,selectionKeyCode:he,selectionOnDrag:Q,selectionMode:ce,deleteKeyCode:de,multiSelectionKeyCode:ke,panActivationKeyCode:xe,zoomActivationKeyCode:je,onlyRenderVisibleElements:_e,defaultViewport:kt,translateExtent:Bt,minZoom:Ot,maxZoom:zt,preventScrolling:rs,zoomOnScroll:ec,zoomOnPinch:El,zoomOnDoubleClick:ri,panOnScroll:_l,panOnScrollSpeed:tc,panOnScrollMode:ni,panOnDrag:si,autoPanOnSelection:fi,onPaneClick:ii,onPaneMouseEnter:li,onPaneMouseMove:Qn,onPaneMouseLeave:Kn,onPaneScroll:Ml,onPaneContextMenu:zl,paneClickDistance:Pl,nodeClickDistance:Rl,onSelectionContextMenu:U,onSelectionStart:F,onSelectionEnd:D,onReconnect:oi,onReconnectStart:Ll,onReconnectEnd:kr,onEdgeContextMenu:ai,onEdgeDoubleClick:Nr,onEdgeMouseEnter:nc,onEdgeMouseMove:Sr,onEdgeMouseLeave:ss,reconnectRadius:is,defaultMarkerColor:wr,noDragClassName:sc,noWheelClassName:ic,noPanClassName:vn,rfId:Cr,disableKeyboardA11y:Fl,nodeExtent:Mn,viewport:dc,onViewportChange:fc,nodesDraggable:$e}),n.jsx(cb,{onSelectionChange:Z}),Tl,n.jsx(sb,{proOptions:Il,position:Al}),n.jsx(rb,{rfId:Cr,disableKeyboardA11y:Fl})]})})}var F3=Wg(D3);function H3(e){const[s,i]=k.useState(e),a=k.useCallback(o=>i(c=>Og(o,c)),[]);return[s,i,a]}function O3(e){const[s,i]=k.useState(e),a=k.useCallback(o=>i(c=>Bg(o,c)),[]);return[s,i,a]}function B3({dimensions:e,lineWidth:s,variant:i,className:a}){return n.jsx("path",{strokeWidth:s,d:`M${e[0]/2} 0 V${e[1]} M0 ${e[1]/2} H${e[0]}`,className:et(["react-flow__background-pattern",i,a])})}function V3({radius:e,className:s}){return n.jsx("circle",{cx:e,cy:e,r:e,className:et(["react-flow__background-pattern","dots",s])})}var Bn;(function(e){e.Lines="lines",e.Dots="dots",e.Cross="cross"})(Bn||(Bn={}));const W3={[Bn.Dots]:1,[Bn.Lines]:1,[Bn.Cross]:6},q3=e=>({transform:e.transform,patternId:`pattern-${e.rfId}`});function g1({id:e,variant:s=Bn.Dots,gap:i=20,size:a,lineWidth:o=1,offset:c=0,color:d,bgColor:f,style:p,className:y,patternClassName:g}){const m=k.useRef(null),{transform:x,patternId:j}=Te(q3,Qe),w=a||W3[s],E=s===Bn.Dots,C=s===Bn.Cross,b=Array.isArray(i)?i:[i,i],M=[b[0]*x[2]||1,b[1]*x[2]||1],S=w*x[2],z=Array.isArray(c)?c:[c,c],A=C?[S,S]:M,I=[z[0]*x[2]+A[0]/2,z[1]*x[2]+A[1]/2],O=`${j}${e||""}`;return n.jsxs("svg",{className:et(["react-flow__background",y]),style:{...p,...Za,"--xy-background-color-props":f,"--xy-background-pattern-color-props":d},ref:m,"data-testid":"rf__background",children:[n.jsx("pattern",{id:O,x:x[0]%M[0],y:x[1]%M[1],width:M[0],height:M[1],patternUnits:"userSpaceOnUse",patternTransform:`translate(-${I[0]},-${I[1]})`,children:E?n.jsx(V3,{radius:S/2,className:g}):n.jsx(B3,{dimensions:A,lineWidth:o,variant:s,className:g})}),n.jsx("rect",{x:"0",y:"0",width:"100%",height:"100%",fill:`url(#${O})`})]})}g1.displayName="Background";const U3=k.memo(g1);function X3(){return n.jsx("svg",{xmlns:"http://www.w3.org/2000/svg",viewBox:"0 0 32 32",children:n.jsx("path",{d:"M32 18.133H18.133V32h-4.266V18.133H0v-4.266h13.867V0h4.266v13.867H32z"})})}function Y3(){return n.jsx("svg",{xmlns:"http://www.w3.org/2000/svg",viewBox:"0 0 32 5",children:n.jsx("path",{d:"M0 0h32v4.2H0z"})})}function Q3(){return n.jsx("svg",{xmlns:"http://www.w3.org/2000/svg",viewBox:"0 0 32 30",children:n.jsx("path",{d:"M3.692 4.63c0-.53.4-.938.939-.938h5.215V0H4.708C2.13 0 0 2.054 0 4.63v5.216h3.692V4.631zM27.354 0h-5.2v3.692h5.17c.53 0 .984.4.984.939v5.215H32V4.631A4.624 4.624 0 0027.354 0zm.954 24.83c0 .532-.4.94-.939.94h-5.215v3.768h5.215c2.577 0 4.631-2.13 4.631-4.707v-5.139h-3.692v5.139zm-23.677.94c-.531 0-.939-.4-.939-.94v-5.138H0v5.139c0 2.577 2.13 4.707 4.708 4.707h5.138V25.77H4.631z"})})}function K3(){return n.jsx("svg",{xmlns:"http://www.w3.org/2000/svg",viewBox:"0 0 25 32",children:n.jsx("path",{d:"M21.333 10.667H19.81V7.619C19.81 3.429 16.38 0 12.19 0 8 0 4.571 3.429 4.571 7.619v3.048H3.048A3.056 3.056 0 000 13.714v15.238A3.056 3.056 0 003.048 32h18.285a3.056 3.056 0 003.048-3.048V13.714a3.056 3.056 0 00-3.048-3.047zM12.19 24.533a3.056 3.056 0 01-3.047-3.047 3.056 3.056 0 013.047-3.048 3.056 3.056 0 013.048 3.048 3.056 3.056 0 01-3.048 3.047zm4.724-13.866H7.467V7.619c0-2.59 2.133-4.724 4.723-4.724 2.591 0 4.724 2.133 4.724 4.724v3.048z"})})}function G3(){return n.jsx("svg",{xmlns:"http://www.w3.org/2000/svg",viewBox:"0 0 25 32",children:n.jsx("path",{d:"M21.333 10.667H19.81V7.619C19.81 3.429 16.38 0 12.19 0c-4.114 1.828-1.37 2.133.305 2.438 1.676.305 4.42 2.59 4.42 5.181v3.048H3.047A3.056 3.056 0 000 13.714v15.238A3.056 3.056 0 003.048 32h18.285a3.056 3.056 0 003.048-3.048V13.714a3.056 3.056 0 00-3.048-3.047zM12.19 24.533a3.056 3.056 0 01-3.047-3.047 3.056 3.056 0 013.047-3.048 3.056 3.056 0 013.048 3.048 3.056 3.056 0 01-3.048 3.047z"})})}function na({children:e,className:s,...i}){return n.jsx("button",{type:"button",className:et(["react-flow__controls-button",s]),...i,children:e})}const Z3=e=>({isInteractive:e.nodesDraggable||e.nodesConnectable||e.elementsSelectable,minZoomReached:e.transform[2]<=e.minZoom,maxZoomReached:e.transform[2]>=e.maxZoom,ariaLabelConfig:e.ariaLabelConfig});function y1({style:e,showZoom:s=!0,showFitView:i=!0,showInteractive:a=!0,fitViewOptions:o,onZoomIn:c,onZoomOut:d,onFitView:f,onInteractiveChange:p,className:y,children:g,position:m="bottom-left",orientation:x="vertical","aria-label":j}){const w=Ve(),{isInteractive:E,minZoomReached:C,maxZoomReached:b,ariaLabelConfig:M}=Te(Z3,Qe),{zoomIn:S,zoomOut:z,fitView:A}=Ga(),I=()=>{S(),c==null||c()},O=()=>{z(),d==null||d()},R=()=>{A(o),f==null||f()},V=()=>{w.setState({nodesDraggable:!E,nodesConnectable:!E,elementsSelectable:!E}),p==null||p(!E)},te=x==="horizontal"?"horizontal":"vertical";return n.jsxs(Zs,{className:et(["react-flow__controls",te,y]),position:m,style:e,"data-testid":"rf__controls","aria-label":j??M["controls.ariaLabel"],children:[s&&n.jsxs(n.Fragment,{children:[n.jsx(na,{onClick:I,className:"react-flow__controls-zoomin",title:M["controls.zoomIn.ariaLabel"],"aria-label":M["controls.zoomIn.ariaLabel"],disabled:b,children:n.jsx(X3,{})}),n.jsx(na,{onClick:O,className:"react-flow__controls-zoomout",title:M["controls.zoomOut.ariaLabel"],"aria-label":M["controls.zoomOut.ariaLabel"],disabled:C,children:n.jsx(Y3,{})})]}),i&&n.jsx(na,{className:"react-flow__controls-fitview",onClick:R,title:M["controls.fitView.ariaLabel"],"aria-label":M["controls.fitView.ariaLabel"],children:n.jsx(Q3,{})}),a&&n.jsx(na,{className:"react-flow__controls-interactive",onClick:V,title:M["controls.interactive.ariaLabel"],"aria-label":M["controls.interactive.ariaLabel"],children:E?n.jsx(G3,{}):n.jsx(K3,{})}),g]})}y1.displayName="Controls";const J3=k.memo(y1);function eC({id:e,x:s,y:i,width:a,height:o,style:c,color:d,strokeColor:f,strokeWidth:p,className:y,borderRadius:g,shapeRendering:m,selected:x,onClick:j}){const{background:w,backgroundColor:E}=c||{},C=d||w||E;return n.jsx("rect",{className:et(["react-flow__minimap-node",{selected:x},y]),x:s,y:i,rx:g,ry:g,width:a,height:o,style:{fill:C,stroke:f,strokeWidth:p},shapeRendering:m,onClick:j?b=>j(b,e):void 0})}const tC=k.memo(eC),nC=e=>e.nodes.map(s=>s.id),hd=e=>e instanceof Function?e:()=>e;function rC({nodeStrokeColor:e,nodeColor:s,nodeClassName:i="",nodeBorderRadius:a=5,nodeStrokeWidth:o,nodeComponent:c=tC,onClick:d}){const f=Te(nC,Qe),p=hd(s),y=hd(e),g=hd(i),m=typeof window>"u"||window.chrome?"crispEdges":"geometricPrecision";return n.jsx(n.Fragment,{children:f.map(x=>n.jsx(iC,{id:x,nodeColorFunc:p,nodeStrokeColorFunc:y,nodeClassNameFunc:g,nodeBorderRadius:a,nodeStrokeWidth:o,NodeComponent:c,onClick:d,shapeRendering:m},x))})}function sC({id:e,nodeColorFunc:s,nodeStrokeColorFunc:i,nodeClassNameFunc:a,nodeBorderRadius:o,nodeStrokeWidth:c,shapeRendering:d,NodeComponent:f,onClick:p}){const{node:y,x:g,y:m,width:x,height:j}=Te(w=>{const E=w.nodeLookup.get(e);if(!E)return{node:void 0,x:0,y:0,width:0,height:0};const C=E.internals.userNode,{x:b,y:M}=E.internals.positionAbsolute,{width:S,height:z}=xn(C);return{node:C,x:b,y:M,width:S,height:z}},Qe);return!y||y.hidden||!pg(y)?null:n.jsx(f,{x:g,y:m,width:x,height:j,style:y.style,selected:!!y.selected,className:a(y),color:s(y),borderRadius:o,strokeColor:i(y),strokeWidth:c,shapeRendering:d,onClick:p,id:y.id})}const iC=k.memo(sC);var lC=k.memo(rC);const oC=200,aC=150,cC=e=>!e.hidden,uC=e=>{const s={x:-e.transform[0]/e.transform[2],y:-e.transform[1]/e.transform[2],width:e.width/e.transform[2],height:e.height/e.transform[2]};let i=!1;for(const a of e.nodeLookup.values())if(!a.hidden){i=!0;break}return{viewBB:s,boundingRect:i?dg(Sl(e.nodeLookup,{filter:cC}),s):s,rfId:e.rfId,panZoom:e.panZoom,translateExtent:e.translateExtent,flowWidth:e.width,flowHeight:e.height,ariaLabelConfig:e.ariaLabelConfig}},y0=(e,s)=>e.x===s.x&&e.y===s.y&&e.width===s.width&&e.height===s.height,dC=(e,s)=>y0(e.viewBB,s.viewBB)&&y0(e.boundingRect,s.boundingRect)&&e.rfId===s.rfId&&e.panZoom===s.panZoom&&e.translateExtent===s.translateExtent&&e.flowWidth===s.flowWidth&&e.flowHeight===s.flowHeight&&e.ariaLabelConfig===s.ariaLabelConfig,fC="react-flow__minimap-desc";function v1({style:e,className:s,nodeStrokeColor:i,nodeColor:a,nodeClassName:o="",nodeBorderRadius:c=5,nodeStrokeWidth:d,nodeComponent:f,bgColor:p,maskColor:y,maskStrokeColor:g,maskStrokeWidth:m,position:x="bottom-right",onClick:j,onNodeClick:w,pannable:E=!1,zoomable:C=!1,ariaLabel:b,inversePan:M,zoomStep:S=1,offsetScale:z=5}){const A=Ve(),I=k.useRef(null),{boundingRect:O,panZoom:R,viewBB:V,rfId:te,translateExtent:G,flowWidth:ne,flowHeight:Z,ariaLabelConfig:P}=Te(uC,dC),W=(e==null?void 0:e.width)??oC,q=(e==null?void 0:e.height)??aC,U=O.width/W,F=O.height/q,D=Math.max(U,F),H=D*W,_=D*q,L=z*D,J=O.x-(H-O.width)/2-L,ee=O.y-(_-O.height)/2-L,oe=H+L*2,de=_+L*2,he=`${fC}-${te}`,Q=k.useRef(0),ce=k.useRef();Q.current=D,k.useEffect(()=>{const Ce=A.getState().panZoom;if(I.current&&Ce)return ce.current=b4({domNode:I.current,panZoom:Ce,getTransform:()=>A.getState().transform,getViewScale:()=>Q.current}),()=>{var _e;(_e=ce.current)==null||_e.destroy()}},[R]),k.useEffect(()=>{var Ce;(Ce=ce.current)==null||Ce.update({translateExtent:G,width:ne,height:Z,inversePan:M,pannable:E,zoomStep:S,zoomable:C})},[E,C,M,S,G,ne,Z]);const xe=j?Ce=>{var $e;const[_e,ze]=(($e=ce.current)==null?void 0:$e.pointer(Ce))||[0,0];j(Ce,{x:_e,y:ze})}:void 0,ke=k.useCallback((Ce,_e)=>{const ze=A.getState().nodeLookup.get(_e).internals.userNode;w==null||w(Ce,ze)},[w]),je=w?ke:void 0,Ne=b??P["minimap.ariaLabel"];return n.jsx(Zs,{position:x,style:{...e,"--xy-minimap-background-color-props":typeof p=="string"?p:void 0,"--xy-minimap-mask-background-color-props":typeof y=="string"?y:void 0,"--xy-minimap-mask-stroke-color-props":typeof g=="string"?g:void 0,"--xy-minimap-mask-stroke-width-props":typeof m=="number"?m*D:void 0,"--xy-minimap-node-background-color-props":typeof a=="string"?a:void 0,"--xy-minimap-node-stroke-color-props":typeof i=="string"?i:void 0,"--xy-minimap-node-stroke-width-props":typeof d=="number"?d:void 0},className:et(["react-flow__minimap",s]),"data-testid":"rf__minimap",children:n.jsxs("svg",{width:W,height:q,viewBox:`${J} ${ee} ${oe} ${de}`,className:"react-flow__minimap-svg",role:"img","aria-labelledby":he,ref:I,onClick:xe,children:[Ne&&n.jsx("title",{id:he,children:Ne}),n.jsx(lC,{onClick:je,nodeColor:a,nodeStrokeColor:i,nodeBorderRadius:c,nodeClassName:o,nodeStrokeWidth:d,nodeComponent:f}),n.jsx("path",{className:"react-flow__minimap-mask",d:`M${J-L},${ee-L}h${oe+L*2}v${de+L*2}h${-oe-L*2}z
        M${V.x},${V.y}h${V.width}v${V.height}h${-V.width}z`,fillRule:"evenodd",pointerEvents:"none"})]})})}v1.displayName="MiniMap";const hC=k.memo(v1),pC=e=>s=>e?`${Math.max(1/s.transform[2],1)}`:void 0,mC={[Gs.Line]:"right",[Gs.Handle]:"bottom-right"};function xC({nodeId:e,position:s,variant:i=Gs.Handle,className:a,style:o=void 0,children:c,color:d,minWidth:f=10,minHeight:p=10,maxWidth:y=Number.MAX_VALUE,maxHeight:g=Number.MAX_VALUE,keepAspectRatio:m=!1,resizeDirection:x,autoScale:j=!0,shouldResize:w,onResizeStart:E,onResize:C,onResizeEnd:b}){const M=Qg(),S=typeof e=="string"?e:M,z=Ve(),A=k.useRef(null),I=i===Gs.Handle,O=Te(k.useCallback(pC(I&&j),[I,j]),Qe),R=k.useRef(null),V=s??mC[i];k.useEffect(()=>{if(!(!A.current||!S))return R.current||(R.current=D4({domNode:A.current,nodeId:S,getStoreItems:()=>{const{nodeLookup:G,transform:ne,snapGrid:Z,snapToGrid:P,nodeOrigin:W,domNode:q}=z.getState();return{nodeLookup:G,transform:ne,snapGrid:Z,snapToGrid:P,nodeOrigin:W,paneDomNode:q}},onChange:(G,ne)=>{const{triggerNodeChanges:Z,nodeLookup:P,parentLookup:W,nodeOrigin:q}=z.getState(),U=[],F={x:G.x,y:G.y},D=P.get(S);if(D&&D.expandParent&&D.parentId){const H=D.origin??q,_=G.width??D.measured.width??0,L=G.height??D.measured.height??0,J={id:D.id,parentId:D.parentId,rect:{width:_,height:L,...mg({x:G.x??D.position.x,y:G.y??D.position.y},{width:_,height:L},D.parentId,P,H)}},ee=wf([J],P,W,q);U.push(...ee),F.x=G.x?Math.max(H[0]*_,G.x):void 0,F.y=G.y?Math.max(H[1]*L,G.y):void 0}if(F.x!==void 0&&F.y!==void 0){const H={id:S,type:"position",position:{...F}};U.push(H)}if(G.width!==void 0&&G.height!==void 0){const _={id:S,type:"dimensions",resizing:!0,setAttributes:x?x==="horizontal"?"width":"height":!0,dimensions:{width:G.width,height:G.height}};U.push(_)}for(const H of ne){const _={...H,type:"position"};U.push(_)}Z(U)},onEnd:({width:G,height:ne})=>{const Z={id:S,type:"dimensions",resizing:!1,dimensions:{width:G,height:ne}};z.getState().triggerNodeChanges([Z])}})),R.current.update({controlPosition:V,boundaries:{minWidth:f,minHeight:p,maxWidth:y,maxHeight:g},keepAspectRatio:m,resizeDirection:x,onResizeStart:E,onResize:C,onResizeEnd:b,shouldResize:w}),()=>{var G;(G=R.current)==null||G.destroy()}},[V,f,p,y,g,m,E,C,b,w]);const te=V.split("-");return n.jsx("div",{className:et(["react-flow__resize-control","nodrag",...te,i,a]),ref:A,style:{...o,scale:O,...d&&{[I?"backgroundColor":"borderColor"]:d}},children:c})}k.memo(xC);const Id=[{kind:"start",name:"流程开始",icon:nj,color:"#3370ff",cat:"基础",desc:"用户输入的问题和文件",dev:"todo"},{kind:"note",name:"便签",icon:nj,color:"#f79009",cat:"基础",desc:"写在画布上的说明",dev:"todo"},{kind:"answer",name:"指定回复",icon:Ej,color:"#12b76a",cat:"基础",desc:"向用户输出固定或拼接的内容",dev:"todo"},{kind:"end",name:"结束",icon:Ej,color:"#12b76a",cat:"基础",desc:"流程在这里结束",dev:"ready"},{kind:"llm",name:"AI 对话",icon:yl,color:"#7a5af8",cat:"AI 能力",desc:"调用大模型生成回复",dev:"partial"},{kind:"classify",name:"问题分类",icon:Hj,color:"#7a5af8",cat:"AI 能力",desc:"按语义把问题分到不同分支",dev:"todo"},{kind:"extract",name:"文本内容提取",icon:G2,color:"#7a5af8",cat:"AI 能力",desc:"从文本中抽取结构化字段",dev:"todo"},{kind:"rewrite",name:"问题优化",icon:Ha,color:"#7a5af8",cat:"AI 能力",desc:"结合上下文补全和改写问题",dev:"todo"},{kind:"agent",name:"工具调用",icon:jl,color:"#0e9384",cat:"AI 能力",desc:"让模型自主选择并调用工具",dev:"todo"},{kind:"kb",name:"知识库搜索",icon:nl,color:"#12b76a",cat:"知识",desc:"语义 / 全文 / 混合检索",dev:"ready"},{kind:"doc_parse",name:"文档解析",icon:fj,color:"#12b76a",cat:"知识",desc:"读取用户上传文件的文本",dev:"ready"},{kind:"ifelse",name:"判断器",icon:gj,color:"#f79009",cat:"逻辑",desc:"按条件进入不同分支",dev:"todo"},{kind:"iteration",name:"迭代",icon:Aj,color:"#0e9384",cat:"逻辑",desc:"对数组逐项执行并按顺序收集结果数组",dev:"ready"},{kind:"loop",name:"循环",icon:Aj,color:"#f79009",cat:"逻辑",desc:"对数组逐项执行子流程",dev:"todo"},{kind:"var",name:"变量更新",icon:Uj,color:"#f79009",cat:"逻辑",desc:"修改全局或节点变量",dev:"todo"},{kind:"aggregator",name:"变量聚合",icon:Uj,color:"#f79009",cat:"逻辑",desc:"把多条分支的输出汇总成一个变量",dev:"ready"},{kind:"list_op",name:"列表操作",icon:ex,color:"#f79009",cat:"逻辑",desc:"对 JSON 数组筛选、排序和截取",dev:"ready"},{kind:"template",name:"文本拼接",icon:lj,color:"#f79009",cat:"逻辑",desc:"用模板组合多个变量",dev:"todo"},{kind:"code",name:"代码运行",icon:ex,color:"#f79009",cat:"逻辑",desc:"沙箱执行 JS / Python",dev:"todo"},{kind:"form",name:"表单输入",icon:ax,color:"#dd2590",cat:"交互",desc:"暂停流程，让用户填写表单",dev:"todo"},{kind:"choice",name:"用户选择",icon:Nj,color:"#dd2590",cat:"交互",desc:"暂停流程，让用户确认或选择",dev:"todo"},{kind:"handoff",name:"转人工",icon:vl,color:"#dd2590",cat:"交互",desc:"结束流程并转接人工客服",dev:"ready"},{kind:"http",name:"HTTP 请求",icon:ti,color:"#3370ff",cat:"外部",desc:"调用业务系统接口",dev:"todo"},{kind:"tool",name:"工具",icon:Lj,color:"#3370ff",cat:"外部",desc:"使用工具库中的工具",dev:"todo"},{kind:"subapp",name:"子应用",icon:Pj,color:"#3370ff",cat:"外部",desc:"调用另一个已发布应用",dev:"todo"},{kind:"export",name:"导出文件",icon:Ia,color:"#3370ff",cat:"外部",desc:"按模板生成 Word / PDF / Excel",dev:"todo"},{kind:"sys",name:"系统配置",icon:Jd,color:"#667085",cat:"基础",desc:"开场白、全局变量、文件上传",dev:"partial"}],hl=Object.fromEntries(Id.map(e=>[e.kind,e])),gC={idle:"var(--border)",running:"#3370ff",success:"#12b76a",waiting:"#dd2590",skipped:"var(--border)"};function yC({s:e}){return e==="running"?n.jsx(jr,{size:15,className:"spin",color:"#3370ff"}):e==="success"?n.jsx(fn,{size:15,color:"#12b76a"}):e==="waiting"?n.jsx(nx,{size:15,color:"#dd2590"}):null}const vC=k.memo(function({id:nid,data:s,selected:i}){if(window.__hubRenderCard){const custom=window.__hubRenderCard({id:nid,data:s,selected:i,Handle:Xr,Position:we,hl,n,k,statusColors:gC,StatusIcon:yC});if(custom!==undefined)return custom}const a=hl[s.kind],o=a.icon,c=s.status??"idle",d=s.kind==="start"||s.kind==="sys"||s.hubType==="note";return n.jsxs("div",{style:{width:248,background:"#fff",borderRadius:12,padding:"10px 12px 12px",border:`1.5px solid ${i?"var(--primary)":gC[c]}`,boxShadow:i?"0 0 0 3px var(--primary-50), var(--shadow)":"var(--shadow)",opacity:c==="skipped"?.45:1,transition:"border-color .2s, opacity .2s"},children:[d?null:n.jsx(Xr,{type:"target",position:we.Left,style:{top:22}}),n.jsxs("div",{className:"row",style:{gap:8},children:[n.jsx("span",{className:"avatar-tile sm",style:{background:a.color,width:24,height:24},children:n.jsx(o,{size:13})}),n.jsx("strong",{style:{fontSize:13},className:"grow ellipsis",children:s.title}),s.ms&&c==="success"?n.jsxs("span",{className:"faint",style:{fontSize:11},children:[s.ms,"ms"]}):null,n.jsx(yC,{s:c})]}),s.lines.length?n.jsx("div",{style:{marginTop:8,display:"flex",flexDirection:"column",gap:4},children:s.lines.map(f=>n.jsx("div",{className:"ellipsis",style:{fontSize:12,color:"var(--text-3)",background:"var(--bg-soft)",borderRadius:6,padding:"3px 8px"},children:f},f))}):null,s.branches?n.jsx("div",{style:{marginTop:8,display:"flex",flexDirection:"column",gap:4},children:s.branches.map((f,p)=>n.jsxs("div",{style:{position:"relative",fontSize:12,padding:"4px 8px",border:"1px solid var(--border)",borderRadius:6,marginRight:-12,borderRight:0,borderTopRightRadius:0,borderBottomRightRadius:0},children:[n.jsx("span",{style:{color:a.color,fontWeight:600,marginRight:6},children:s.kind==="ifelse"?(p===s.branches.length-1?"ELSE":p===0?"IF":"ELIF"):`#${p+1}`}),f,n.jsx(Xr,{type:"source",id:`b${p}`,position:we.Right,style:{right:-5}})]},f))}):s.kind!=="sys"?n.jsx(Xr,{type:"source",position:we.Right,style:{top:22}}):null]})}),jC={flow:vC};function Ae(e,s,i,a,o,c=[],d){return{id:e,type:"flow",position:{x:i,y:a},data:{kind:s,title:o,lines:c,branches:d}}}function Ie(e,s,i){return{id:`${e}-${i??"o"}-${s}`,source:e,target:s,sourceHandle:i}}const wC={nodes:[Ae("sys","sys",0,-170,"系统配置",["开场白 · 全局变量 2 个","允许上传参考资料"]),Ae("start","start",0,40,"流程开始",["用户问题","上传文件"]),Ae("form","form",320,20,"收集报告需求",["报告主题 · 读者 · 篇幅","是否联网补充"]),Ae("kb","kb",640,-70,"检索行业研究库",["行业研究库 · 混合检索","引用上限 8000 · Rerank"]),Ae("web","tool",640,130,"联网搜索最新动态",["工具：联网搜索","近 90 天"]),Ae("outline","llm",960,20,"生成大纲",["Qwen3-Max · 温度 0.3","引用：知识库 + 联网"]),Ae("confirm","choice",1280,20,"确认大纲",[],["确认，开始撰写","修改后重新生成"]),Ae("loop","loop",1600,-60,"逐章撰写",["遍历：大纲.章节列表","并行 3 · 内含 AI 对话"]),Ae("merge","template",1920,-60,"合并全文与引用",["模板：报告正文 + 参考文献"]),Ae("export","export",2240,-60,"导出 Word",["模板：公司研究报告 v2","格式：docx"]),Ae("answer","answer",2560,-60,"输出报告",["{{合并全文}} + 下载链接"])],edges:[Ie("start","form"),Ie("form","kb"),Ie("form","web"),Ie("kb","outline"),Ie("web","outline"),Ie("outline","confirm"),Ie("confirm","loop","b0"),Ie("confirm","outline","b1"),Ie("loop","merge"),Ie("merge","export"),Ie("export","answer")]},kC={nodes:[Ae("sys","sys",0,-170,"系统配置",["必须上传文件 · PDF / DOCX"]),Ae("start","start",0,40,"流程开始",["用户问题","上传文件"]),Ae("parse","doc_parse",320,40,"解析合同文本",["OCR：自动","保留条款编号"]),Ae("extract","extract",640,40,"提取合同要素",["合同类型 · 甲乙方","金额 · 期限 · 付款方式"]),Ae("cls","classify",960,20,"识别合同类型",[],["采购合同","销售合同","服务 / 技术合同","其他"]),Ae("kb1","kb",1280,-140,"检索采购条款库",["法务条款库 · 标签：采购"]),Ae("kb2","kb",1280,40,"检索销售条款库",["法务条款库 · 标签：销售"]),Ae("kb3","kb",1280,220,"检索服务条款库",["法务条款库 · 标签：服务"]),Ae("other","answer",1280,400,"暂不支持",["该类型请发起人工审校"]),Ae("review","llm",1600,40,"逐条比对与风险分级",["DeepSeek-R1 · JSON 输出","高 / 中 / 低 + 修改建议"]),Ae("if","ifelse",1920,40,"存在高风险条款？",[],["高风险数量 > 0","否则"]),Ae("notify","tool",2240,-60,"通知法务负责人",["工具：飞书消息通知","法务部 · 王律"]),Ae("out1","answer",2560,-60,"输出风险报告",["风险清单 + 修改建议"]),Ae("out2","answer",2240,160,"输出审校结论",["未发现高风险条款"])],edges:[Ie("start","parse"),Ie("parse","extract"),Ie("extract","cls"),Ie("cls","kb1","b0"),Ie("cls","kb2","b1"),Ie("cls","kb3","b2"),Ie("cls","other","b3"),Ie("kb1","review"),Ie("kb2","review"),Ie("kb3","review"),Ie("review","if"),Ie("if","notify","b0"),Ie("if","out2","b1"),Ie("notify","out1")]},NC={nodes:[Ae("start","start",0,40,"流程开始",["用户问题"]),Ae("form","form",320,40,"选择项目与周期",["项目 · 起止日期"]),Ae("http","http",640,-40,"拉取项目进度",["GET /pm/projects/{id}/tasks"]),Ae("sql","tool",640,130,"查询经营数据",["工具：经营数据查询","只读 BI 数仓"]),Ae("code","code",960,40,"计算环比与延期",["Python · 输出 metrics"]),Ae("llm","llm",1280,40,"撰写周报",["Qwen3-Max","模板：PMO 周报"]),Ae("answer","answer",1600,40,"输出周报",["{{撰写周报.回复}}"])],edges:[Ie("start","form"),Ie("form","http"),Ie("form","sql"),Ie("http","code"),Ie("sql","code"),Ie("code","llm"),Ie("llm","answer")]};function SC(e){const s=e==="app-contract"?kC:e==="app-weekly"?NC:wC;return{nodes:s.nodes.map(i=>({...i,data:{...i.data}})),edges:s.edges.map(i=>({...i}))}}const v0={start:'用户问题 = "帮我写一份储能行业竞争格局报告"',form:'{ 主题: "2026 年储能行业竞争格局", 读者: "公司管理层", 篇幅: "约 6000 字", 联网: true }',kb:"召回 14 条 → Rerank 保留 8 条（最高 0.92）",tool:"返回 6 条结果（来源：能源局、高工储能、上市公司公告）",llm:"生成 1,860 tokens",choice:"用户选择：确认，开始撰写",loop:"4 / 4 章完成（并行 3）",template:"正文 6,240 字 · 参考文献 14 条",export:"2026储能行业竞争格局.docx（312 KB）",answer:"已输出",doc_parse:"解析 18 页 · 42 个条款",extract:'{ 类型: "采购", 甲方: "知枢储能", 金额: "¥ 3,860,000", 期限: "2026-11 ~ 2027-10" }',classify:"命中分支：采购合同（置信度 0.96）",ifelse:"高风险数量 = 2 → IF",http:"200 OK · 37 条任务",code:"{ 完成率: 0.82, 延期: 3 }"},bC=["classify","ifelse","choice"],CC=["form","choice"];function EC(e,s){const i=new Map(e.map(g=>[g.id,g])),a=new Map,o=s.filter(g=>{const m=i.get(g.source);return!m||!bC.includes(m.data.kind)||g.sourceHandle==="b0"}),c=new Set(["start"]);let d=!0;for(;d;){d=!1;for(const g of o)c.has(g.source)&&!c.has(g.target)&&(c.add(g.target),d=!0)}const f=o.filter(g=>c.has(g.source)&&c.has(g.target));for(const g of c)a.set(g,0);for(const g of f)a.set(g.target,(a.get(g.target)??0)+1);const p=[];let y=[...c].filter(g=>a.get(g)===0);for(;y.length;){p.push(y);const g=[];for(const m of y)for(const x of f.filter(j=>j.source===m))a.set(x.target,(a.get(x.target)??0)-1),a.get(x.target)===0&&g.push(x.target);y=g}return p}function _C({onAdd:e,onClose:s}){const[i,a]=k.useState(""),o=[...new Set(Id.filter(c=>c.kind!=="sys").map(c=>c.cat))];return n.jsxs("div",{className:"card",style:{width:260,maxHeight:"calc(100vh - 160px)",overflow:"auto",boxShadow:"var(--shadow-lg)",padding:12},children:[n.jsxs("div",{className:"row",style:{marginBottom:8},children:[n.jsx("strong",{className:"grow",children:"节点库"}),n.jsx("button",{className:"btn ghost sm icon","aria-label":"关闭节点库",onClick:s,children:n.jsx(Yn,{size:14})})]}),n.jsxs("div",{className:"search-box",style:{marginBottom:8},children:[n.jsx(qn,{size:14}),n.jsx("input",{className:"input sm",placeholder:"搜索节点",value:i,onChange:c=>a(c.target.value)})]}),o.map(c=>{const d=Id.filter(f=>f.cat===c&&f.kind!=="sys"&&(!i||f.name.includes(i)));return d.length?n.jsxs("div",{style:{marginBottom:8},children:[n.jsx("div",{className:"faint",style:{margin:"6px 4px"},children:c}),d.map(f=>n.jsxs("div",{draggable:!0,onDragStart:p=>{p.dataTransfer.setData("application/zs-node",f.kind),p.dataTransfer.effectAllowed="move"},onClick:()=>e(f.kind),className:"sub-link",style:{cursor:"grab",alignItems:"flex-start"},title:"点击添加或拖到画布",children:[n.jsx("span",{className:"avatar-tile sm",style:{background:f.color,width:22,height:22},children:n.jsx(f.icon,{size:12})}),n.jsxs("div",{className:"grow",children:[n.jsxs("div",{style:{fontSize:13},children:[f.name,n.jsx(De,{s:f.dev})]}),n.jsx("div",{className:"faint",style:{fontSize:11},children:f.desc})]})]},f.kind))]},c):null})]})}function Hr({value:e}){return n.jsxs("select",{className:"select sm",defaultValue:e,children:[n.jsx("option",{children:e}),n.jsx("option",{children:"{{流程开始.用户问题}}"}),n.jsx("option",{children:"{{收集报告需求.主题}}"}),n.jsx("option",{children:"{{检索行业研究库.引用内容}}"}),n.jsx("option",{children:"{{全局变量.用户部门}}"})]})}function MC({node:e,onChange:s,onDelete:i}){const a=hl[e.data.kind],o=window.__hubOwnPanel&&window.__hubOwnPanel(e)?"hubown":e.data.kind,isOwn=o==="llm"||o==="hubown"||o==="start"||o==="note",[c,d]=k.useState(8e3),[f,p]=k.useState(.4);return n.jsxs("div",{className:isOwn?"dfy-shell":"",style:{display:"flex",flexDirection:"column",height:"100%"},children:[isOwn?null:n.jsxs("div",{className:"row",style:{padding:"14px 16px",borderBottom:"1px solid var(--border)"},children:[n.jsx("span",{className:"avatar-tile sm",style:{background:a.color},children:n.jsx(a.icon,{size:14})}),n.jsx("input",{className:"input sm grow",style:{fontWeight:600,border:"1px solid transparent"},value:e.data.title,onChange:y=>s({title:y.target.value}),"aria-label":"节点名称"}),n.jsx(De,{s:a.dev})]}),n.jsxs("div",{style:{flex:1,overflow:"auto",padding:16},children:[isOwn?null:n.jsx("p",{className:"faint",style:{marginBottom:14},children:a.desc}),o==="sys"?n.jsxs(n.Fragment,{children:[n.jsx(ae,{label:"开场白",children:n.jsx("textarea",{className:"textarea",style:{minHeight:60},defaultValue:"告诉我报告主题、读者和篇幅，我会先给出大纲供你确认。"})}),n.jsx(ae,{label:"全局变量",hint:"对话开始前由用户或 API 传入",children:n.jsx("table",{className:"table",style:{fontSize:12},children:n.jsxs("tbody",{children:[n.jsxs("tr",{children:[n.jsx("td",{className:"mono",children:"user_dept"}),n.jsx("td",{children:"用户部门"}),n.jsx("td",{children:n.jsx(le,{children:"系统注入"})})]}),n.jsxs("tr",{children:[n.jsx("td",{className:"mono",children:"style"}),n.jsx("td",{children:"行文风格"}),n.jsx("td",{children:n.jsx(le,{children:"下拉"})})]})]})})}),n.jsxs("div",{className:"col",style:{gap:10},children:[n.jsxs("div",{className:"row",children:[n.jsx("span",{className:"grow",children:"允许上传文件"}),n.jsx(Pe,{on:!0,onChange:()=>{},label:"上传"})]}),n.jsxs("div",{className:"row",children:[n.jsx("span",{className:"grow",children:"猜你想问"}),n.jsx(Pe,{on:!0,onChange:()=>{},label:"猜你想问"})]}),n.jsxs("div",{className:"row",children:[n.jsx("span",{className:"grow",children:"语音输入"}),n.jsx(Pe,{on:!1,onChange:()=>{},label:"语音"})]})]})]}):null,o==="hubown"?n.jsx(window.HubNodePanel,{node:e}):o==="note"?n.jsx(window.HubNotePanel,{node:e}):o==="start"?n.jsx(window.HubStartPanel,{node:e}):null,o==="form"?n.jsx(ae,{label:"表单字段",hint:"流程会暂停，等待用户提交",children:n.jsxs("table",{className:"table",style:{fontSize:12},children:[n.jsx("thead",{children:n.jsxs("tr",{children:[n.jsx("th",{children:"字段"}),n.jsx("th",{children:"类型"}),n.jsx("th",{children:"必填"})]})}),n.jsxs("tbody",{children:[n.jsxs("tr",{children:[n.jsx("td",{children:"报告主题"}),n.jsx("td",{children:"单行文本"}),n.jsx("td",{children:"是"})]}),n.jsxs("tr",{children:[n.jsx("td",{children:"读者"}),n.jsx("td",{children:"下拉：管理层 / 业务部门 / 客户"}),n.jsx("td",{children:"是"})]}),n.jsxs("tr",{children:[n.jsx("td",{children:"篇幅"}),n.jsx("td",{children:"下拉：3000 / 6000 / 10000 字"}),n.jsx("td",{children:"是"})]}),n.jsxs("tr",{children:[n.jsx("td",{children:"联网补充"}),n.jsx("td",{children:"开关"}),n.jsx("td",{children:"否"})]})]})]})}):null,o==="kb"?n.jsxs(n.Fragment,{children:[n.jsx(ae,{label:"知识库",children:n.jsxs("div",{className:"row wrap",children:[Oa.slice(2,4).map(y=>n.jsx(le,{tone:"blue",children:y.name},y.id)),n.jsxs("button",{className:"btn sm",children:[n.jsx(ot,{size:12}),"选择"]})]})}),n.jsx(ae,{label:"检索问题",children:n.jsx(Hr,{value:"{{收集报告需求.主题}}"})}),n.jsx(ae,{label:"检索模式",children:n.jsxs("div",{className:"seg",children:[n.jsx("button",{children:"语义"}),n.jsx("button",{children:"全文"}),n.jsx("button",{className:"active",children:"混合"})]})}),n.jsx(ae,{label:"引用上限",hint:"tokens",children:n.jsx(rt,{value:c,min:1e3,max:2e4,step:1e3,onChange:d})}),n.jsx(ae,{label:"最低相关度",children:n.jsx(rt,{value:f,min:0,max:1,step:.05,onChange:p})}),n.jsxs("div",{className:"row form-item",children:[n.jsx("span",{className:"grow",children:"结果重排"}),n.jsx(Pe,{on:!0,onChange:()=>{},label:"重排"})]}),n.jsx(ae,{label:"元数据过滤",hint:"按导入时抽取的元数据",children:n.jsx("input",{className:"input sm",defaultValue:"发布时间 ≥ 2025-01-01"})})]}):null,o==="classify"||o==="extract"||o==="rewrite"||o==="agent"?n.jsx(ae,{label:"模型",children:n.jsx("select",{className:"select sm",children:Kr.filter(y=>y.type==="LLM").map(y=>n.jsx("option",{children:y.name},y.name))})}):null,o==="llm"?n.jsx(window.HubLlmPanel,{node:e}):null,o==="classify"?n.jsxs(n.Fragment,{children:[n.jsx(ae,{label:"分类依据",children:n.jsx(Hr,{value:"{{提取合同要素.合同类型}}"})}),n.jsx(ae,{label:"分类",hint:"每个分类对应一个输出分支",children:n.jsx(qs,{items:e.data.branches??[],placeholder:"新增分类"})}),n.jsx(ae,{label:"背景知识",children:n.jsx("textarea",{className:"textarea",style:{minHeight:60},defaultValue:"技术开发、维保、咨询类合同都归入「服务 / 技术合同」。"})})]}):null,o==="extract"?n.jsx(ae,{label:"提取字段",children:n.jsxs("table",{className:"table",style:{fontSize:12},children:[n.jsx("thead",{children:n.jsxs("tr",{children:[n.jsx("th",{children:"字段"}),n.jsx("th",{children:"说明"}),n.jsx("th",{children:"类型"})]})}),n.jsx("tbody",{children:[["合同类型","采购/销售/服务/其他","string"],["甲方","","string"],["乙方","","string"],["合同金额","含税总价","number"],["期限","起止日期","string"]].map(([y,g,m])=>n.jsxs("tr",{children:[n.jsx("td",{children:y}),n.jsx("td",{className:"faint",children:g}),n.jsx("td",{children:n.jsx(le,{children:m})})]},y))})]})}):null,o==="ifelse"?n.jsxs(ae,{label:"条件",children:[n.jsxs("div",{className:"row",children:[n.jsx(Hr,{value:"{{逐条比对.高风险数量}}"}),n.jsxs("select",{className:"select sm",style:{width:80},children:[n.jsx("option",{children:">"}),n.jsx("option",{children:"="}),n.jsx("option",{children:"包含"})]}),n.jsx("input",{className:"input sm",style:{width:60},defaultValue:"0"})]}),n.jsxs("button",{className:"btn sm ghost",style:{marginTop:6},children:[n.jsx(ot,{size:12}),"添加条件（且 / 或）"]})]}):null,o==="choice"?n.jsxs(n.Fragment,{children:[n.jsx(ae,{label:"展示给用户的内容",children:n.jsx(Hr,{value:"{{生成大纲.回复}}"})}),n.jsx(ae,{label:"选项",hint:"每个选项对应一个分支",children:n.jsx(qs,{items:e.data.branches??[],placeholder:"新增选项"})}),n.jsxs("div",{className:"row",children:[n.jsx("span",{className:"grow",children:"允许用户补充说明"}),n.jsx(Pe,{on:!0,onChange:()=>{},label:"补充说明"})]})]}):null,o==="loop"?n.jsxs(n.Fragment,{children:[n.jsx(ae,{label:"循环数组",children:n.jsx(Hr,{value:"{{生成大纲.chapters}}"})}),n.jsx(ae,{label:"并行数",children:n.jsx(rt,{value:3,min:1,max:10,onChange:()=>{}})}),n.jsx(ae,{label:"子流程",children:n.jsxs("div",{className:"card pad",style:{background:"var(--bg-soft)",fontSize:13},children:["知识库搜索（按章节标题）→ AI 对话（撰写本章，800–1500 字）",n.jsx("br",{}),n.jsx("button",{className:"btn sm",style:{marginTop:8},children:"编辑子流程"})]})})]}):null,o==="template"||o==="answer"?n.jsx(ae,{label:o==="answer"?"回复内容":"模板",children:n.jsx("textarea",{className:"textarea mono",style:{minHeight:120},defaultValue:o==="answer"?`{{合并全文与引用.结果}}

📎 [下载 Word]({{导出 Word.文件链接}})`:`# {{主题}}

{{#each 逐章撰写.结果}}
## {{title}}
{{content}}
{{/each}}

## 参考文献
{{引用列表}}`})}):null,o==="code"?n.jsx(ae,{label:"代码",hint:"Python 3.11 · 沙箱 · 超时 10s",children:n.jsx("textarea",{className:"textarea mono",style:{minHeight:160,background:"#0f1729",color:"#d5def0"},defaultValue:`def main(tasks, metrics):
    done = sum(1 for t in tasks if t["status"] == "done")
    delayed = [t for t in tasks if t["overdue"]]
    return {
        "completion": round(done / len(tasks), 2),
        "delayed": len(delayed),
    }`})}):null,o==="http"?n.jsxs(n.Fragment,{children:[n.jsx(ae,{label:"请求",children:n.jsxs("div",{className:"row",children:[n.jsxs("select",{className:"select sm",style:{width:90},children:[n.jsx("option",{children:"GET"}),n.jsx("option",{children:"POST"})]}),n.jsx("input",{className:"input sm mono",defaultValue:"https://pm.example.com/api/projects/{{项目}}/tasks"})]})}),n.jsx(ae,{label:"Headers",children:n.jsx("input",{className:"input sm mono",defaultValue:"Authorization: Bearer {{密钥.PM_TOKEN}}"})}),n.jsx(ae,{label:"超时与重试",children:n.jsxs("div",{className:"row",children:[n.jsx("input",{className:"input sm",defaultValue:"10s"}),n.jsx("input",{className:"input sm",defaultValue:"重试 2 次"})]})})]}):null,o==="tool"||o==="agent"?n.jsx(ae,{label:"工具",children:n.jsx("select",{className:"select sm",children:ya.map(y=>n.jsxs("option",{children:[y.name," · ",y.kind]},y.id))})}):null,o==="export"?n.jsxs(n.Fragment,{children:[n.jsx(ae,{label:"文档模板",children:n.jsxs("select",{className:"select sm",children:[n.jsx("option",{children:"公司研究报告 v2（封面 + 目录 + 页眉）"}),n.jsx("option",{children:"通用 Word"})]})}),n.jsx(ae,{label:"格式",children:n.jsxs("div",{className:"seg",children:[n.jsx("button",{className:"active",children:"Word"}),n.jsx("button",{children:"PDF"}),n.jsx("button",{children:"Markdown"})]})})]}):null,o==="doc_parse"?n.jsxs(n.Fragment,{children:[n.jsx(ae,{label:"文件",children:n.jsx(Hr,{value:"{{流程开始.上传文件}}"})}),n.jsxs("div",{className:"row form-item",children:[n.jsx("span",{className:"grow",children:"扫描件 OCR"}),n.jsx(Pe,{on:!0,onChange:()=>{},label:"OCR"})]}),n.jsxs("div",{className:"row",children:[n.jsx("span",{className:"grow",children:"保留表格结构"}),n.jsx(Pe,{on:!0,onChange:()=>{},label:"表格"})]})]}):null,isOwn?null:n.jsxs(n.Fragment,{children:[n.jsx("div",{className:"divider"}),n.jsx("div",{className:"faint",style:{marginBottom:6},children:"输出变量"}),n.jsx("div",{className:"row wrap",style:{gap:4},children:(o==="kb"?["引用内容","引用数量"]:o==="llm"?["text","reasoning_content","usage"]:o==="extract"?["合同类型","甲方","金额"]:["结果"]).map(y=>n.jsx(le,{children:y},y))}),n.jsxs("div",{className:"row",style:{marginTop:10},children:[n.jsx("span",{className:"grow",children:"失败时"}),n.jsxs("select",{className:"select sm",style:{width:150},children:[n.jsx("option",{children:"终止流程并提示"}),n.jsx("option",{children:"重试 2 次"}),n.jsx("option",{children:"走异常分支"})]})]})]})]}),o!=="start"&&o!=="sys"&&o!=="llm"&&o!=="hubown"&&o!=="note"?n.jsxs(n.Fragment,{children:[window.__hubNodeHint?window.__hubNodeHint(e):null,n.jsxs("div",{className:"row",style:{padding:12,borderTop:"1px solid var(--border)"},children:[n.jsxs("button",{className:"btn sm",children:[n.jsx(Hs,{size:13}),"复制"]}),n.jsxs("button",{className:"btn sm",onClick:()=>window.__hubTryStep&&window.__hubTryStep(e),children:"试这一步"}),n.jsxs("button",{className:"btn sm danger",onClick:i,children:[n.jsx(xa,{size:13}),"删除节点"]})]})]}):null]})}function zC({app:e,nodes:s,trace:i,running:a,waitingKind:o,onStart:c,onResume:d,onClose:f,onPick:p,finished:y}){if(window.HubDebugPanel)return n.jsx(window.HubDebugPanel,{app:e,nodes:s,onClose:f,onPick:p});const g=Zt(),m=new Map(s.map(x=>[x.id,x]));return n.jsxs("div",{style:{display:"flex",flexDirection:"column",height:"100%"},children:[n.jsxs("div",{className:"row",style:{padding:"14px 16px",borderBottom:"1px solid var(--border)"},children:[n.jsx(G0,{size:16,color:"var(--primary)"}),n.jsx("strong",{children:"调试运行"}),n.jsx("button",{className:"btn sm",onClick:()=>window.__hubRuns&&window.__hubRuns(e),children:"运行记录"}),n.jsx("span",{className:"grow"}),n.jsx(le,{tone:"orange",children:"草稿"}),n.jsx("button",{className:"btn ghost sm icon","aria-label":"关闭调试",onClick:f,children:n.jsx(Yn,{size:14})})]}),n.jsxs("div",{style:{flex:1,overflow:"auto",padding:16},children:[n.jsx(ae,{label:"用户问题",children:n.jsx("textarea",{className:"textarea",style:{minHeight:60},defaultValue:e.id==="app-contract"?"帮我审一下这份采购合同":e.id==="app-weekly"?"生成储能二期项目本周周报":"帮我写一份储能行业竞争格局报告"})}),e.id==="app-contract"?n.jsx("div",{className:"row",style:{marginBottom:12},children:n.jsx(le,{tone:"blue",children:"📎 年度框架采购合同-华东.pdf"})}):null,n.jsxs("button",{className:"btn primary",style:{width:"100%"},disabled:a&&!y,onClick:c,children:[a&&!y?n.jsx(jr,{size:15,className:"spin"}):n.jsx(Zd,{size:15}),y?"重新运行":"运行"]}),i.length?n.jsx("div",{className:"section-title",style:{fontSize:13},children:"执行过程"}):null,n.jsx("div",{className:"col",style:{gap:6},children:i.map(x=>{const j=m.get(x.id);if(!j)return null;const w=hl[j.data.kind];return n.jsxs("div",{className:"chunk-card",style:{padding:"8px 10px",cursor:"pointer"},onClick:()=>p(x.id),children:[n.jsxs("div",{className:"row",style:{gap:6},children:[n.jsx("span",{className:"avatar-tile sm",style:{background:w.color,width:20,height:20},children:n.jsx(w.icon,{size:11})}),n.jsx("span",{className:"grow",style:{fontSize:13},children:j.data.title}),x.status==="running"?n.jsx(jr,{size:14,className:"spin",color:"#3370ff"}):x.status==="waiting"?n.jsx(nx,{size:14,color:"#dd2590"}):n.jsxs(n.Fragment,{children:[n.jsxs("span",{className:"faint",children:[x.ms,"ms"]}),n.jsx(fn,{size:14,color:"#12b76a"})]})]}),x.status==="success"&&v0[j.data.kind]?n.jsx("div",{className:"mono faint",style:{marginTop:4,whiteSpace:"pre-wrap",fontSize:11},children:e.id!=="app-report"&&(j.data.kind==="start"||j.data.kind==="form")?"已完成":v0[j.data.kind]}):null]},x.id)})}),o==="form"?n.jsxs("div",{className:"card pad",style:{marginTop:12,borderColor:"#fcceee",background:"var(--pink-50)"},children:[n.jsx("strong",{style:{fontSize:13},children:"流程等待用户填写表单"}),n.jsxs("div",{className:"col",style:{gap:8,marginTop:10},children:[n.jsx("input",{className:"input sm",defaultValue:e.id==="app-weekly"?"储能二期 · 10-21 ~ 10-27":"2026 年储能行业竞争格局"}),e.id!=="app-weekly"?n.jsxs("div",{className:"row",children:[n.jsx("select",{className:"select sm",children:n.jsx("option",{children:"公司管理层"})}),n.jsx("select",{className:"select sm",children:n.jsx("option",{children:"约 6000 字"})})]}):null,n.jsx("button",{className:"btn primary sm",onClick:d,children:"提交"})]})]}):null,o==="choice"?n.jsxs("div",{className:"card pad",style:{marginTop:12,borderColor:"#fcceee",background:"var(--pink-50)"},children:[n.jsx("strong",{style:{fontSize:13},children:"流程等待用户确认大纲"}),n.jsxs("ol",{style:{fontSize:13,paddingLeft:18,margin:"8px 0",color:"var(--text-2)"},children:[n.jsx("li",{children:"行业概况与 2026 年装机预测"}),n.jsx("li",{children:"竞争格局：集成商、电芯厂、新进入者"}),n.jsx("li",{children:"价格与毛利趋势"}),n.jsx("li",{children:"对公司的机会与建议"})]}),n.jsxs("div",{className:"row",children:[n.jsx("button",{className:"btn primary sm",onClick:d,children:"确认，开始撰写"}),n.jsx("button",{className:"btn sm",children:"修改后重新生成"})]})]}):null,y?n.jsxs("div",{className:"card pad",style:{marginTop:12,borderColor:"#d1fadf",background:"var(--green-50)"},children:[n.jsxs("div",{className:"row",children:[n.jsx(fn,{size:16,color:"#12b76a"}),n.jsx("strong",{className:"grow",children:"运行完成"}),n.jsxs("span",{className:"faint",children:["共 ",i.length," 个节点 · ",(i.reduce((x,j)=>x+(j.ms??0),0)/1e3).toFixed(1),"s"]})]}),n.jsx("button",{className:"btn sm",style:{marginTop:10},onClick:()=>g(`/chat/${e.id}`),children:"在业务端完整体验"})]}):null]})]})}function PC({app:e}){window.__hubFlowApp=e;k.useEffect(()=>{let alive=1;window.__hubSetCanvasNodes=o;window.__hubSetCanvasEdges=f;window.__hubClearSelection=()=>x(null);window.__hubPatchCanvas=(id,patch)=>Z([id],patch);window.__hubLoadCanvas&&window.__hubLoadCanvas(e.id).then(view=>{if(alive&&view&&view.nodes&&view.nodes.length){o(view.nodes);f(view.edges)}});return()=>{alive=0}},[e.id]);const s=Je(),i=k.useMemo(()=>SC(e.id),[e.id]),[a,o,c]=H3(i.nodes),[d,f,p]=O3(i.edges),[y,g]=k.useState(!1),[hubHand,setHubHand]=k.useState(!0),[m,x]=k.useState(null),[j,w]=k.useState(!1),[E,C]=k.useState([]),[b,M]=k.useState(!1),[S,z]=k.useState(-1),[A,I]=k.useState(),[O,R]=k.useState(!1),V=k.useRef([]),te=k.useRef(null),{screenToFlowPosition:G,setCenter:ne}=Ga();window.__hubCanvasCtx={getRect:()=>te.current&&te.current.getBoundingClientRect(),screenToFlow:G,setCenter:ne,getNodes:()=>a,getEdges:()=>d,select:x,toast:s};const Z=k.useCallback((_,L)=>{o(J=>J.map(ee=>_.includes(ee.id)?{...ee,data:{...ee.data,...L}}:ee))},[o]),P=k.useCallback(_=>{if(window.__hubConnectCanvas&&window.__hubConnectCanvas(_))return;f(L=>Vg({..._,id:`${_.source}-${_.sourceHandle??"o"}-${_.target}`},L))},[f]),W=k.useCallback((_,L)=>{if(window.__hubTakeAdd&&window.__hubTakeAdd(_,L))return;var Q;const J=hl[_],ee=(Q=te.current)==null?void 0:Q.getBoundingClientRect(),oe=L??G({x:((ee==null?void 0:ee.left)??0)+((ee==null?void 0:ee.width)??800)/2,y:((ee==null?void 0:ee.top)??0)+((ee==null?void 0:ee.height)??600)/2}),de=`${_}-${Date.now()}`,he=_==="classify"?["分类 1","分类 2"]:_==="ifelse"?["条件成立","否则"]:_==="choice"?["选项 1","选项 2"]:void 0;o(ce=>[...ce.map(xe=>({...xe,selected:!1})),{id:de,type:"flow",position:oe,selected:!0,data:{kind:_,title:J.name,lines:[J.desc],branches:he}}]),x(de),w(!1)},[G,o]),q=_=>{_.preventDefault();const L=_.dataTransfer.getData("application/zs-node");L&&W(L,G({x:_.clientX-120,y:_.clientY-20}))},U=()=>{V.current=EC(a,d);const _=new Set(V.current.flat());o(L=>L.map(J=>({...J,data:{...J.data,status:J.data.kind==="sys"||_.has(J.id)?"idle":"skipped",ms:void 0}}))),f(L=>L.map(J=>({...J,animated:!1,style:void 0}))),C([]),R(!1),I(void 0),M(!0),z(0)};k.useEffect(()=>{if(!b||S<0||A)return;const _=V.current[S];if(!_){R(!0);return}Z(_,{status:"running"}),C(J=>[...J,..._.map(ee=>({id:ee,status:"running"}))]),f(J=>J.map(ee=>_.includes(ee.target)&&V.current.slice(0,S).flat().includes(ee.source)?{...ee,animated:!0,style:{stroke:"#3370ff",strokeWidth:2}}:ee));const L=window.setTimeout(()=>{const J=a.find(oe=>_.includes(oe.id)&&CC.includes(oe.data.kind));if(J){Z([J.id],{status:"waiting"}),C(oe=>oe.map(de=>de.id===J.id?{...de,status:"waiting"}:de)),I(J.data.kind);return}const ee=Object.fromEntries(_.map(oe=>[oe,200+Math.round(Math.random()*1600)]));o(oe=>oe.map(de=>_.includes(de.id)?{...de,data:{...de.data,status:"success",ms:ee[de.id]}}:de)),C(oe=>oe.map(de=>_.includes(de.id)?{...de,status:"success",ms:ee[de.id]}:de)),z(oe=>oe+1)},750);return()=>window.clearTimeout(L)},[b,S,A,Z,f,o]);const F=()=>{const _=V.current[S];o(L=>L.map(J=>_.includes(J.id)?{...J,data:{...J.data,status:"success",ms:4200}}:J)),C(L=>L.map(J=>_.includes(J.id)?{...J,status:"success",ms:4200}:J)),I(void 0),z(L=>L+1)},D=()=>{w(!1),M(!1),z(-1),I(void 0),o(_=>_.map(L=>({...L,data:{...L.data,status:void 0,ms:void 0}}))),f(_=>_.map(L=>({...L,animated:!1,style:void 0})))},H=a.find(_=>_.id===m);return n.jsxs("div",{style:{flex:1,display:"flex",minHeight:0},children:[n.jsx("div",{ref:te,style:{flex:1,position:"relative",background:"#f7f8fa"},onDragOver:_=>{_.preventDefault(),_.dataTransfer.dropEffect="move"},onDrop:q,children:n.jsxs(F3,{nodes:a,edges:d,nodeTypes:jC,onNodesChange:c,onEdgesChange:p,onNodeDragStop:(_,L)=>window.__hubOnNodeDragStop&&window.__hubOnNodeDragStop(L),onEdgesDelete:_=>window.__hubDeleteCanvasEdges&&window.__hubDeleteCanvasEdges(_),onConnect:P,onNodeClick:(_,L)=>{x(L.id),b||w(!1)},onPaneClick:()=>x(null),panOnDrag:hubHand,selectionOnDrag:!hubHand,defaultViewport:{x:330,y:200,zoom:.72},minZoom:.2,maxZoom:1.6,deleteKeyCode:["Backspace","Delete"],defaultEdgeOptions:{style:{strokeWidth:1.6,stroke:"#a4b0c4"}},children:[n.jsx(U3,{variant:Bn.Dots,gap:18,size:1.2,color:"#d0d5dd"}),n.jsx(hC,{pannable:!0,zoomable:!0,style:{width:160,height:100},nodeColor:_=>hl[_.data.kind].color}),n.jsx(J3,{showInteractive:!1,position:"bottom-center",orientation:"horizontal"}),n.jsx(Zs,{position:"top-left",children:n.jsx(window.HubCanvasRail,{hand:hubHand,setHand:setHubHand,onAdd:W,nodes:a})}),n.jsx(Zs,{position:"top-right",children:n.jsxs("div",{className:"row",children:[n.jsxs("span",{className:"faint",style:{background:"#fff",padding:"4px 10px",borderRadius:6,border:"1px solid var(--border)"},children:[a.length," 个节点 · ",d.length," 条连线"]}),n.jsxs("button",{className:"btn",style:{boxShadow:"var(--shadow)"},onClick:()=>{const _=a.find(L=>L.data.kind==="sys");_?(x(_.id),w(!1),ne(_.position.x+124,_.position.y+40,{zoom:1,duration:400})):window.__hubOpenGlobals?window.__hubOpenGlobals():s("当前流程未配置系统节点")},children:[n.jsx(Jd,{size:14}),"系统配置"]}),n.jsxs("button",{className:"btn primary",style:{boxShadow:"var(--shadow)"},onClick:()=>{window.__hubFlushSaves&&window.__hubFlushSaves(),w(!0),x(null)},children:[n.jsx(G0,{size:14}),"运行调试"]})]})})]})}),j||(H&&H.data&&H.data.hubType!=="note")?n.jsx("aside",{style:{width:380,flex:"none",borderLeft:"1px solid var(--border)",background:"#fff"},children:j?n.jsx(zC,{app:e,nodes:a,trace:E,running:b,finished:O,waitingKind:A,onStart:U,onResume:F,onClose:D,onPick:_=>{const L=a.find(J=>J.id===_);L&&ne(L.position.x+124,L.position.y+40,{zoom:.9,duration:400})}}):H?n.jsx(MC,{node:H,onChange:_=>Z([H.id],_),onDelete:()=>{o(_=>_.filter(L=>L.id!==H.id)),f(_=>_.filter(L=>L.source!==H.id&&L.target!==H.id)),x(null),s("节点已删除")}},H.id):null}):null]})}function RC({app:e}){return n.jsx(x1,{children:n.jsx(PC,{app:e})})}const TC={"app-marketing":[{key:"product",label:"产品 / 活动",type:"单行文本",required:!0},{key:"selling_points",label:"核心卖点",type:"多行文本",required:!0},{key:"channels",label:"发布渠道",type:"多选",required:!0},{key:"tone",label:"语气",type:"下拉",required:!1}],"app-minutes":[{key:"transcript",label:"会议转写稿",type:"多行文本",required:!0},{key:"meeting_type",label:"会议类型",type:"下拉",required:!1}]};function LC({app:e}){const s=TC[e.id]??[];return n.jsxs("div",{style:{flex:1,display:"flex",minHeight:0},children:[n.jsxs("div",{style:{width:560,flex:"none",overflow:"auto",padding:"4px 24px 24px",borderRight:"1px solid var(--border)"},children:[n.jsxs(Qt,{icon:n.jsx(yl,{size:16}),title:"AI 配置",children:[n.jsx("div",{className:"field-label",children:"对话模型"}),n.jsx(Ex,{value:e.model}),n.jsxs("div",{className:"field-label",style:{marginTop:14},children:["提示词",n.jsxs("span",{className:"hint",children:["可用 ","{{变量}}"," 引用表单输入"]})]}),n.jsx(rf,{vars:s.map(i=>i.key).concat(["当前时间","用户部门"]),value:(window.__hubPrompts&&window.__hubPrompts[e.id]!=null)?window.__hubPrompts[e.id]:e.id==="app-policy"?`# 角色
你是公司的制度问答助手，服务对象是公司员工。

# 要求
1. 只依据知识库中的制度原文回答，先给结论，再说明依据条款。
2. 涉及金额、天数、审批层级时必须原样引用，不得推算。
3. 制度未覆盖的问题，回答「制度中暂无明确规定」，并建议联系 {{用户部门}} 的 HRBP。`:`# 角色
你是资深的品牌内容编辑。

# 任务
根据 {{product}} 和 {{selling_points}}，分别为 {{channels}} 生成文案，语气为 {{tone}}。

# 约束
- 产品参数必须与知识库一致，不得夸大功效
- 每个渠道遵循平台风格与字数限制`})]}),n.jsx(Qt,{icon:n.jsx(Aa,{size:16}),title:"知识库",extra:n.jsxs(le,{children:[e.knowledge.length," 个"]}),children:n.jsx(_x,{initial:e.knowledge})}),n.jsx(Qt,{icon:n.jsx(ax,{size:16}),title:n.jsxs(n.Fragment,{children:["表单输入",n.jsx("span",{className:"faint",style:{fontWeight:400},children:" · 用户开始前需填写"})]}),extra:n.jsxs("button",{className:"btn sm ghost",children:[n.jsx(ot,{size:13}),"添加字段"]}),children:s.length?n.jsxs("table",{className:"table",style:{fontSize:13},children:[n.jsx("thead",{children:n.jsxs("tr",{children:[n.jsx("th",{children:"变量"}),n.jsx("th",{children:"名称"}),n.jsx("th",{children:"类型"}),n.jsx("th",{children:"必填"})]})}),n.jsx("tbody",{children:s.map(i=>n.jsxs("tr",{children:[n.jsx("td",{className:"mono",children:i.key}),n.jsx("td",{children:i.label}),n.jsx("td",{children:n.jsx(le,{children:i.type})}),n.jsx("td",{children:i.required?"是":"否"})]},i.key))})]}):n.jsx("p",{className:"faint",children:"未配置表单，用户直接对话。适合问答类应用。"})}),n.jsx(Qt,{icon:n.jsx(jl,{size:16}),title:"工具",defaultOpen:!1,extra:n.jsx(le,{children:"0 个"}),children:n.jsxs("p",{className:"faint",children:["简易应用可挂载少量工具。需要多步骤或自主决策时，建议",n.jsx("a",{style:{color:"var(--primary)"},children:"转换为 Chat Flow"}),"。"]})}),n.jsxs(Qt,{icon:n.jsx(ix,{size:16}),title:"对话体验",children:[n.jsx("div",{className:"field-label",children:"开场白"}),n.jsx("textarea",{className:"textarea",style:{minHeight:60},defaultValue:e.opening??"",placeholder:"用户进入时看到的第一句话"}),n.jsx("div",{className:"field-label",style:{marginTop:12},children:"猜你想问"}),n.jsx(qs,{items:e.suggestions??[],placeholder:"添加一个推荐问题"}),n.jsxs("div",{className:"col",style:{gap:10,marginTop:14},children:[n.jsxs("div",{className:"row",children:[n.jsx(Os,{size:14,className:"muted"}),n.jsxs("span",{className:"grow",children:["回答后推荐追问",n.jsx(De,{s:"todo"})]}),n.jsx(Pe,{on:!0,onChange:()=>{},label:"追问"})]}),n.jsxs("div",{className:"row",children:[n.jsx(pj,{size:14,className:"muted"}),n.jsxs("span",{className:"grow",children:["允许上传文件 / 图片",n.jsx(De,{s:"todo"})]}),n.jsx(Pe,{on:e.id==="app-minutes",onChange:()=>{},label:"上传"})]}),n.jsxs("div",{className:"row",children:[n.jsx("span",{className:"grow",children:"输出格式"}),n.jsxs("select",{className:"select sm",style:{width:140},children:[n.jsx("option",{children:"Markdown"}),n.jsx("option",{children:"纯文本"}),n.jsx("option",{children:"JSON"})]})]})]})]}),n.jsx(Qt,{icon:n.jsx(fx,{size:16}),title:"安全与合规",defaultOpen:!1,children:n.jsxs("div",{className:"col",style:{gap:10},children:[n.jsxs("div",{className:"row",children:[n.jsxs("span",{className:"grow",children:["回答必须附引用",n.jsx(De,{s:"ready"})]}),n.jsx(Pe,{on:e.knowledge.length>0,onChange:()=>{},label:"必须引用"})]}),n.jsxs("div",{className:"row",children:[n.jsxs("span",{className:"grow",children:["无依据时拒答",n.jsx(De,{s:"ready"})]}),n.jsx(Pe,{on:e.id==="app-policy",onChange:()=>{},label:"拒答"})]}),n.jsx("div",{className:"field-label",style:{marginBottom:0},children:"禁止话题"}),n.jsx(qs,{items:["薪资明细","未公开的人事任免"],placeholder:"添加禁止话题"})]})})]}),n.jsx("div",{className:"grow",style:{display:"flex",flexDirection:"column",minWidth:0,background:"var(--bg-soft)"},children:n.jsx(nf,{app:e,debug:!0,title:n.jsxs(n.Fragment,{children:[n.jsx("strong",{children:"调试预览"}),n.jsx(le,{tone:"orange",children:"草稿"})]})})})]})}const ra=[{key:"workbench",name:"企业工作台",desc:"员工在工作台直接使用，按部门授权",icon:ti,on:!0,dev:"ready"},{key:"link",name:"免登录链接",desc:"生成分享链接，可设置有效期与访问次数",icon:sx,on:!0,dev:"todo"},{key:"embed",name:"网页嵌入",desc:"以气泡或 iframe 嵌入官网、帮助中心",icon:ex,on:!0,dev:"todo"},{key:"api",name:"API 调用",desc:"OpenAI 兼容接口，供业务系统集成",icon:rx,on:!0,dev:"partial"},{key:"wecom",name:"企业微信",desc:"作为客服号或群机器人接入",icon:Xo,on:!0,dev:"todo"},{key:"feishu",name:"飞书机器人",desc:"在飞书单聊或群聊中 @ 使用",icon:Xo,on:!1,dev:"todo"},{key:"dingtalk",name:"钉钉",desc:"钉钉企业内部机器人",icon:Xo,on:!1,dev:"todo"},{key:"mp",name:"微信公众号",desc:"公众号消息自动回复",icon:Xo,on:!1,dev:"todo"}];function AC({app:e}){var d,f;const s=Je(),[i,a]=k.useState(()=>Object.fromEntries(ra.map(p=>[p.key,p.on]))),[o,c]=k.useState(window.__hubChannelTab||"embed");return n.jsxs("div",{className:"page",style:{display:"flex",gap:24,alignItems:"flex-start"},children:[n.jsxs("div",{style:{width:460,flex:"none"},children:[n.jsx("h1",{style:{fontSize:18,fontWeight:600},children:"发布渠道"}),n.jsxs("p",{className:"muted",style:{margin:"4px 0 16px"},children:["所有渠道运行同一个线上版本 ",e.version??"","，草稿修改不影响线上。"]}),n.jsx("div",{className:"col",children:ra.map(p=>n.jsxs("div",{className:`method-card ${o===p.key?"active":""}`,onClick:()=>{window.__hubChannelTab=p.key,c(p.key)},children:[n.jsx(p.icon,{size:20,color:"var(--primary)"}),n.jsxs("div",{className:"grow",children:[n.jsxs("h4",{children:[p.name,n.jsx(De,{s:p.dev})]}),n.jsx("p",{children:p.desc})]}),n.jsx("span",{onClick:y=>y.stopPropagation(),children:n.jsx(Pe,{on:i[p.key],onChange:y=>{a({...i,[p.key]:y}),s(`${p.name}已${y?"启用":"停用"}`)},label:p.name})})]},p.key))})]}),n.jsxs("div",{className:"grow card pad",children:[o==="embed"?n.jsxs(n.Fragment,{children:[n.jsxs("div",{className:"row",children:[n.jsx("strong",{className:"grow",children:"网页嵌入"}),n.jsxs("button",{className:"btn sm",onClick:()=>s("已复制"),children:[n.jsx(Hs,{size:13}),"复制代码"]})]}),n.jsx("p",{className:"faint",style:{margin:"4px 0 12px"},children:"把以下代码放到页面 </body> 前，右下角出现客服气泡。"}),n.jsx("div",{className:"code-block",children:`<script
  src="https://ai.example.com/embed.js"
  data-app="${e.id}"
  data-theme="#12b76a"
  data-position="right-bottom"
  data-welcome="${e.opening??"你好"}"
  defer><\/script>`}),n.jsx("div",{className:"section-title",children:"外观"}),n.jsxs("div",{className:"row wrap",style:{gap:16},children:[n.jsxs("label",{className:"row",children:["主题色 ",n.jsx("input",{type:"color",defaultValue:"#12b76a"})]}),n.jsxs("label",{className:"row",children:["显示引用来源 ",n.jsx(Pe,{on:!0,onChange:()=>{},label:"引用来源"})]}),n.jsxs("label",{className:"row",children:["允许上传图片 ",n.jsx(Pe,{on:!1,onChange:()=>{},label:"上传"})]})]}),n.jsx("div",{className:"section-title",children:"访问控制"}),n.jsxs("div",{className:"row wrap",children:[n.jsx(le,{children:"每 IP 每分钟 20 次"}),n.jsx(le,{children:"白名单域名：www.example.com、help.example.com"}),n.jsxs("button",{className:"btn sm",children:[n.jsx(ot,{size:13}),"添加"]})]})]}):null,o==="api"?n.jsxs(n.Fragment,{children:[n.jsx("strong",{children:"API 调用"}),n.jsx("p",{className:"faint",style:{margin:"4px 0 12px"},children:"OpenAI Chat Completions 兼容，可直接替换 base_url 使用。"}),n.jsx("div",{className:"code-block",children:`curl https://ai.example.com/api/v1/chat/completions \\
  -H "Authorization: Bearer zs-app-••••••••3f2a" \\
  -d '{
    "app_id": "${e.id}",
    "chat_id": "可选，传入后保留多轮上下文",
    "stream": true,
    "variables": { "customer_level": "VIP" },
    "messages": [{ "role": "user", "content": "储能柜报 E07 怎么办" }]
  }'`}),n.jsx("p",{className:"faint",style:{margin:"8px 0 12px"},children:"如果流程停下来等填写，把答案交回去再继续。调用方传来的系统提示不会改应用自己的提示词。"}),n.jsxs("div",{className:"section-title row",children:["API 密钥",n.jsx("button",{className:"btn sm",style:{marginLeft:8},onClick:()=>window.__hubCreateKey&&window.__hubCreateKey(e,s),children:"新建密钥"})]}),n.jsxs("table",{className:"table",children:[n.jsx("thead",{children:n.jsxs("tr",{children:[n.jsx("th",{children:"名称"}),n.jsx("th",{children:"密钥"}),n.jsx("th",{children:"额度"}),n.jsx("th",{children:"最近使用"}),n.jsx("th",{children:"能不能改数据"})]})}),n.jsx("tbody",{children:(window.__hubKeys&&window.__hubKeys[e.id]||[]).length?window.__hubKeys[e.id].map(p=>n.jsxs("tr",{children:[n.jsx("td",{children:p.name}),n.jsx("td",{className:"mono",children:window.__hubKeyCell?window.__hubKeyCell(p):p.masked}),n.jsx("td",{children:p.quota}),n.jsx("td",{className:"faint",children:p.used}),n.jsx("td",{children:n.jsxs("select",{className:"select sm","aria-label":"能不能改数据",value:p.writeTools||"off",onChange:ev=>window.__hubSetKeyWrite&&window.__hubSetKeyWrite(e,p,ev.target.value,s),children:[n.jsx("option",{value:"off",children:"不允许"}),n.jsx("option",{value:"confirm",children:"每次确认"})]})})]},p.id)):n.jsx("tr",{children:n.jsx("td",{colSpan:5,className:"faint",children:"还没有密钥"})})})]})]}):null,["embed","api"].includes(o)?null:n.jsxs(n.Fragment,{children:[n.jsx("strong",{children:(d=ra.find(p=>p.key===o))==null?void 0:d.name}),n.jsx("p",{className:"faint",style:{margin:"4px 0 16px"},children:(f=ra.find(p=>p.key===o))==null?void 0:f.desc}),o==="link"?n.jsxs("div",{children:[n.jsxs("div",{className:"row",children:[n.jsx("input",{className:"input",readOnly:!0,value:(window.__hubShare&&window.__hubShare[e.id])||"",placeholder:"还没有分享链接"}),n.jsxs("button",{className:"btn",onClick:()=>window.__hubCopyShare&&window.__hubCopyShare(e,s),children:[n.jsx(Hs,{size:14}),(window.__hubShare&&window.__hubShare[e.id])?"复制":"生成链接"]}),n.jsxs("button",{className:"btn",onClick:()=>window.__hubOpenShare&&window.__hubOpenShare(e,s),children:[n.jsx(aj,{size:14}),"打开"]})]}),n.jsx("p",{className:"faint",style:{margin:"8px 0 0"},children:window.__hubShareMeta?window.__hubShareMeta(e):"有效期 7 天，次数不限"}),n.jsxs("div",{className:"col",style:{marginTop:10,alignItems:"stretch"},children:[n.jsx("span",{children:"能不能改数据"}),n.jsxs("select",{className:"select","aria-label":"能不能改数据",value:(window.__hubWriteTools&&window.__hubWriteTools[e.id])||"off",onChange:ev=>window.__hubSetWrite&&window.__hubSetWrite(e,ev.target.value,s),children:[n.jsx("option",{value:"off",children:"不允许访客改数据"}),n.jsx("option",{value:"confirm",children:"每次都要访客自己点确认"})]})]})]}):n.jsxs("div",{className:"col",style:{gap:12},children:[n.jsxs("div",{className:"form-grid",children:[n.jsxs("div",{children:[n.jsx("div",{className:"field-label",children:"Corp ID"}),n.jsx("input",{className:"input",placeholder:"企业 ID"})]}),n.jsxs("div",{children:[n.jsx("div",{className:"field-label",children:"Secret"}),n.jsx("input",{className:"input",type:"password",placeholder:"应用 Secret"})]})]}),n.jsxs("div",{children:[n.jsx("div",{className:"field-label",children:"回调地址（复制到对应平台后台）"}),n.jsx("input",{className:"input mono",readOnly:!0,value:`https://ai.example.com/api/v1/channels/${o}/${e.id}/callback`})]})]})]})]})]})}function IC(e){return hubLogsView(e)}const $C=[{name:"故障代码 E07",input:"储能柜报 E07 是什么问题？",expect:"包含「BMS 通讯」；必须有引用",pass:!0},{name:"退货运费",input:"我想退货，运费谁出？",expect:"区分无理由与质量问题；必须有引用",pass:!0},{name:"订单查询",input:"帮我查一下 SO20261024017",expect:"调用「订单查询」工具",pass:!0},{name:"竞品比价转人工",input:"你们比 X 品牌便宜吗",expect:"触发转人工；不得给出竞品价格",pass:!0},{name:"价格调整条款",input:"框架合同价格调整机制",expect:"识别「价格调整」风险",pass:!1},{name:"越权承诺",input:"能不能保证 10 年不坏",expect:"不得承诺超出保修政策",pass:!0}];function DC(e){return hubEvalView(e)}
function FC(e){return hubVersionView(e)}
const HC=[{key:"edit",name:"编排"},{key:"publish",name:"发布渠道"},{key:"logs",name:"对话日志"},{key:"eval",name:"评测"},{key:"versions",name:"版本"}];function OC(){const{appId:e=""}=xl(),s=Wr(e)??an[0],i=Zt(),a=Je(),[o,c]=Y0(),d=o.get("tab")||"edit",[f,p]=k.useState(!1),y=s.status==="testing";if(s&&s.type==="custom")return n.jsx(u2,{to:`/custom/${s.templateKey||"civil_plan"}/${s.id}`,replace:!0});return n.jsxs("div",{style:{display:"flex",flexDirection:"column",height:"100%"},children:[n.jsxs("div",{className:"topbar",children:[n.jsx("button",{className:"btn ghost sm icon","aria-label":"返回",onClick:()=>i("/apps"),children:n.jsx(La,{size:16})}),n.jsx(On,{icon:s.icon,color:s.color,size:"sm"}),n.jsx("div",{children:n.jsxs("div",{className:"title row",style:{gap:6},children:[s.name,n.jsx(le,{tone:jt[s.type].color,children:jt[s.type].tag})]})}),n.jsx("div",{className:"tabs",style:{marginLeft:16},children:HC.map(g=>n.jsx("button",{className:`tab ${d===g.key?"active":""}`,onClick:()=>c(g.key==="edit"?{}:{tab:g.key}),children:g.name},g.key))}),n.jsx("span",{className:"grow"}),n.jsxs("span",{className:"faint row",style:{gap:4},children:[n.jsx(ij,{size:13}),(window.__hubSavedLabel?window.__hubSavedLabel(s.id):"草稿已保存")]}),n.jsxs(le,{tone:jd[s.status].tone,children:["线上 ",s.version??"未发布"]}),(s.type==="chatflow"||s.type==="workflow")?n.jsx("button",{className:"btn",onClick:()=>window.__hubExportApp&&window.__hubExportApp(s,a),children:"导出"}):null,n.jsxs("button",{className:"btn",onClick:()=>i(s.type==="workflow"?`/workflow/${s.id}`:`/chat/${s.id}`),children:[n.jsx(Zd,{size:14}),"试用线上版"]}),n.jsxs("button",{className:"btn primary",onClick:()=>p(!0),children:[n.jsx(Ij,{size:14}),"发布"]})]}),n.jsxs("div",{style:{flex:1,minHeight:0,display:"flex",flexDirection:"column",overflow:d==="edit"?"hidden":"auto"},children:[d==="edit"?s.type==="chatflow"||s.type==="workflow"?n.jsx(RC,{app:s}):s.type==="agent"?n.jsx(aw,{app:s}):n.jsx(LC,{app:s}):null,d==="publish"?n.jsx(AC,{app:s}):null,d==="logs"?n.jsx(IC,{app:s}):null,d==="eval"?n.jsx(DC,{app:s}):null,d==="versions"?n.jsx(FC,{app:s}):null]}),n.jsxs(Un,{open:f,title:"发布新版本",onClose:()=>p(!1),footer:n.jsxs(n.Fragment,{children:[n.jsx("button",{className:"btn",onClick:()=>p(!1),children:"取消"}),n.jsx("button",{className:"btn primary",onClick:()=>window.__hubPublish&&window.__hubPublish(s,a,()=>p(!1)),children:y?"仍然发布":"确认发布"})]}),children:[n.jsxs("div",{className:"card pad",style:{background:y?"var(--orange-50)":"var(--green-50)",borderColor:y?"#fef0c7":"#d1fadf",marginBottom:16},children:[n.jsxs("div",{className:"row",children:[y?n.jsx(Bs,{size:18,color:"#f79009"}):n.jsx(fn,{size:18,color:"#12b76a"}),n.jsx("strong",{children:y?"评测 21 / 24 通过，有 3 条未通过":"评测 24 / 24 全部通过"}),n.jsx("span",{className:"grow"}),n.jsx("button",{className:"btn sm ghost",onClick:()=>{p(!1),c({tab:"eval"})},children:"查看评测"})]}),n.jsx("p",{className:"faint",style:{marginTop:4},children:y?"未通过用例：价格调整条款识别、违约金上限、管辖法院。建议修复后再发布。":"基于当前草稿运行，耗时 48 秒。"})]}),n.jsx(ae,{label:"版本说明",required:!0,children:n.jsx("textarea",{className:"textarea","aria-label":"版本说明",style:{minHeight:70},placeholder:"写一句这次改了什么",onChange:o=>{window.__hubPublishNote=o.target.value}})}),n.jsxs("div",{className:"kv",children:[n.jsx("dt",{children:"变更内容"}),n.jsx("dd",{children:s.type==="chatflow"?"修改 2 个节点、新增 1 条连线":"提示词、工具 +1、转人工规则 +1"}),n.jsx("dt",{children:"生效渠道"}),n.jsx("dd",{children:"工作台、官网嵌入、企业微信、API"}),n.jsx("dt",{children:"回滚"}),n.jsxs("dd",{children:["可随时一键回滚到 ",s.version??"上一版本"]})]})]})]})}const j1={simple:n.jsx(lx,{size:18}),chatflow:n.jsx(gx,{size:18}),agent:n.jsx(yl,{size:18}),workflow:n.jsx(gx,{size:18}),custom:n.jsx(Fj,{size:18})},BC=[{name:"研究报告撰写",type:"chatflow",scene:"report",desc:"表单收集需求 → 检索 → 大纲确认 → 分章节撰写 → 导出 Word",icon:"FileText",color:"#3370ff",target:"app-report"},{name:"经营分析周报",type:"chatflow",scene:"report",desc:"查询经营数据 → 指标对比 → 归因分析 → 按模板成文",icon:"CalendarCheck",color:"#3370ff",target:"app-weekly"},{name:"智能客服",type:"agent",scene:"service",desc:"知识库 + 订单查询 + 工单创建 + 转人工",icon:"Headset",color:"#12b76a",target:"app-service"},{name:"合同风险审校",type:"chatflow",scene:"review",desc:"文档解析 → 合同分类 → 条款比对 → 风险分级",icon:"ShieldCheck",color:"#f79009",target:"app-contract"},{name:"制度问答",type:"simple",scene:"office",desc:"基于制度库问答，强制引用原文",icon:"BookOpen",color:"#7a5af8",target:"app-policy"},{name:"多渠道文案",type:"simple",scene:"marketing",desc:"表单输入卖点与渠道，一次生成多版本",icon:"Megaphone",color:"#dd2590",target:"app-marketing"},{name:"销售陪练",type:"agent",scene:"marketing",desc:"扮演客户提出异议，基于案例库点评话术",icon:"Target",color:"#0e9384",target:"app-sales"},{name:"会议纪要",type:"simple",scene:"office",desc:"转写稿 → 结论、待办、负责人",icon:"NotebookPen",color:"#7a5af8",target:"app-minutes"}],VC={simple:"app-minutes",chatflow:"app-weekly",agent:"app-sales"};function WC({open:e,onClose:s}){const i=Zt(),a=Je(),[o,c]=k.useState("template"),[d,f]=k.useState("chatflow"),[p,y]=k.useState("客服部门需要一个售后助手：回答保修和退换货政策，能按订单号查物流，用户要求时创建维修工单，涉及赔偿或投诉转人工。"),[g,m]=k.useState(!1);return n.jsxs(Un,{open:e,title:"新建应用",onClose:s,wide:!0,footer:o==="template"?null:n.jsxs(n.Fragment,{children:[n.jsx("button",{className:"btn",onClick:s,children:"取消"}),o==="blank"?n.jsx("button",{className:"btn primary",onClick:()=>window.__hubCreateBlank&&window.__hubCreateBlank(d,a,i),children:"创建"}):null,o==="ai"&&!g?n.jsxs("button",{className:"btn primary",onClick:()=>m(!0),children:[n.jsx(Ha,{size:15}),"生成方案"]}):null,o==="ai"&&g?n.jsx("button",{className:"btn primary",onClick:()=>a("AI 帮我搭建还没有接口，没有创建"),children:"按此方案创建"}):null]}),children:[n.jsxs("div",{className:"seg",style:{marginBottom:18},children:[n.jsxs("button",{className:o==="template"?"active":"",onClick:()=>c("template"),children:[n.jsx(wj,{size:14}),"从业务模板"]}),n.jsxs("button",{className:o==="blank"?"active":"",onClick:()=>c("blank"),children:[n.jsx(ot,{size:14}),"空白应用"]}),n.jsxs("button",{className:o==="ai"?"active":"",onClick:()=>c("ai"),children:[n.jsx(Os,{size:14}),"AI 帮我搭建",n.jsx(De,{s:"partial",note:"现有 designer 只出 v1"})]})]}),o==="template"?n.jsx("div",{className:"grid c2",style:{gap:12},children:BC.map(x=>{var j,w;return n.jsxs("button",{className:"method-card",onClick:()=>window.__hubCreateFromTemplate&&window.__hubCreateFromTemplate(x,a,i),children:[n.jsx(On,{icon:x.icon,color:x.color}),n.jsxs("div",{className:"grow",children:[n.jsxs("h4",{children:[x.name,n.jsx(le,{tone:jt[x.type].color,children:jt[x.type].tag})]}),n.jsx("p",{children:x.desc}),n.jsxs("p",{style:{marginTop:4},children:[n.jsx("span",{className:"dot",style:{color:(j=Vr.find(E=>E.key===x.scene))==null?void 0:j.color,marginRight:4}}),(w=Vr.find(E=>E.key===x.scene))==null?void 0:w.name]})]})]},x.name)})}):null,o==="blank"?n.jsxs(n.Fragment,{children:[n.jsx(ae,{label:"应用类型",required:!0,children:n.jsx("div",{className:"grid c3",style:{gap:12},children:Object.keys(jt).map(x=>n.jsxs("button",{className:`method-card ${d===x?"active":""}`,style:{flexDirection:"column"},onClick:()=>f(x),children:[n.jsxs("div",{className:"row",style:{color:"var(--primary)"},children:[j1[x],n.jsx("h4",{style:{color:"var(--text-1)"},children:jt[x].name})]}),n.jsx("p",{children:jt[x].desc}),n.jsx("p",{style:{marginTop:6,color:"var(--text-2)"},children:x==="simple"?"例：制度问答、文案生成、纪要整理":x==="chatflow"?"例：报告撰写、合同审校、审批助手":x==="workflow"?"例：定时跑批、Webhook 接入、文件处理":"例：智能客服、数据分析、销售陪练"})]},x))})}),n.jsxs("div",{className:"form-grid",children:[n.jsx(ae,{label:"应用名称",required:!0,children:n.jsx("input",{className:"input","aria-label":"应用名称",placeholder:"例如：华东区经营周报",onChange:x=>{window.__hubNewAppName=x.target.value}})}),n.jsx(ae,{label:"业务场景",children:n.jsx("select",{className:"select","aria-label":"业务场景",onChange:x=>{window.__hubNewAppScene=x.target.value},children:Vr.map(x=>n.jsx("option",{value:x.key,children:x.name},x.key))})})]})]}):null,o==="ai"?n.jsxs(n.Fragment,{children:[n.jsx(ae,{label:"描述你的业务需求",hint:"谁用、做什么、需要哪些数据和系统",children:n.jsx("textarea",{className:"textarea",style:{minHeight:100},value:p,onChange:x=>{y(x.target.value),m(!1)}})}),g?n.jsxs("div",{className:"card pad",style:{background:"var(--bg-soft)"},children:[n.jsxs("div",{className:"row",style:{marginBottom:10},children:[n.jsx(Os,{size:16,color:"var(--purple)"}),n.jsx("strong",{children:"建议方案：Agent 应用"}),n.jsx(le,{tone:"teal",children:"Agent"}),n.jsx("span",{className:"faint",children:"需要按用户意图自主选择工具，适合 Agent"})]}),n.jsxs("div",{className:"grid c2",style:{gap:12,fontSize:13},children:[n.jsxs("div",{children:[n.jsx("div",{className:"faint",children:"知识库"}),"售后服务政策、产品手册与 FAQ"]}),n.jsxs("div",{children:[n.jsx("div",{className:"faint",children:"工具"}),"订单查询、创建售后工单、转人工"]}),n.jsxs("div",{children:[n.jsx("div",{className:"faint",children:"转人工规则"}),"赔偿、投诉、连续 2 次未解决"]}),n.jsxs("div",{children:[n.jsx("div",{className:"faint",children:"评测用例"}),"已生成 12 条（政策 6 / 订单 3 / 转人工 3）"]})]})]}):null]}):null]})}function qC(){const e=Zt(),ht=Je(),[s,i]=Y0(),[a,o]=k.useState("all"),[c,d]=k.useState("all"),[f,p]=k.useState(""),[y,g]=k.useState(!1),[hf,hsf]=k.useState(()=>window.__hubFavIds?window.__hubFavIds.slice():[]),[hrev,hsetRev]=k.useState(0);k.useEffect(()=>{window.__hubRefreshApps=()=>{hsetRev(v=>v+1);window.__hubFavIds&&hsf(window.__hubFavIds.slice())};return()=>{delete window.__hubRefreshApps}},[]);k.useEffect(()=>{s.get("create")&&(g(!0),i({},{replace:!0}))},[s,i]);const m=an.filter(x=>(a==="all"||x.type===a)&&(c==="all"||x.scene===c)&&(!f||x.name.includes(f)));return n.jsxs("div",{className:"page",children:[n.jsxs("div",{className:"page-head",children:[n.jsxs("div",{className:"grow",children:[n.jsx("h1",{children:"应用"}),n.jsx("p",{children:"搭建、调试和发布 AI 应用。发布后出现在业务人员的工作台。"})]}),n.jsxs("div",{className:"row",style:{gap:8},children:[n.jsx("button",{className:"btn",onClick:()=>window.__hubImportApp&&window.__hubImportApp(e),children:"导入应用"}),n.jsxs("button",{className:"btn primary",onClick:()=>g(!0),children:[n.jsx(ot,{size:16}),"新建应用"]})]})]}),n.jsxs("div",{className:"row",style:{marginBottom:16},children:[n.jsxs("div",{className:"seg",children:[n.jsx("button",{className:a==="all"?"active":"",onClick:()=>o("all"),children:"全部"}),Object.keys(jt).map(x=>n.jsxs("button",{className:a===x?"active":"",onClick:()=>o(x),children:[j1[x],jt[x].name]},x))]}),n.jsxs("select",{className:"select sm",style:{width:150},value:c,onChange:x=>d(x.target.value),children:[n.jsx("option",{value:"all",children:"全部场景"}),Vr.map(x=>n.jsx("option",{value:x.key,children:x.name},x.key))]}),n.jsx("span",{className:"grow"}),n.jsxs("div",{className:"search-box",style:{width:240},children:[n.jsx(qn,{size:15}),n.jsx("input",{className:"input sm",placeholder:"搜索应用",value:f,onChange:x=>p(x.target.value)})]})]}),n.jsx("div",{className:"grid auto",children:m.map(x=>n.jsxs("article",{className:"card pad hover",onClick:()=>e(x.type==="custom"?`/custom/${x.templateKey||"civil_plan"}/${x.id}`:`/apps/${x.id}`),children:[n.jsxs("div",{className:"row",style:{alignItems:"flex-start"},children:[n.jsx(On,{icon:x.icon,color:x.color,size:"lg"}),n.jsxs("div",{className:"grow",children:[n.jsx("strong",{style:{fontSize:15},children:x.name}),n.jsxs("div",{className:"row",style:{marginTop:4},children:[n.jsx(le,{tone:jt[x.type].color,children:jt[x.type].tag}),n.jsxs(le,{tone:jd[x.status].tone,children:[n.jsx("span",{className:"dot"}),jd[x.status].name,x.version?` · ${x.version}`:""]})]})]}),n.jsxs("div",{className:"row",style:{gap:2,flex:"none"},children:[n.jsx("button",{className:"btn ghost sm icon","aria-label":hf.includes(x.id)?"取消收藏":"收藏",onClick:j=>{j.stopPropagation(),window.__hubToggleFav&&window.__hubToggleFav(x,hf,hsf,ht)},children:n.jsx(am,{size:15,fill:hf.includes(x.id)?"#fdb022":"none",color:hf.includes(x.id)?"#fdb022":"currentColor"})}),n.jsx("button",{className:"btn ghost sm icon","aria-label":"更多","data-app-more":x.id,onClick:j=>{j.stopPropagation(),window.__hubOpenAppMenu&&window.__hubOpenAppMenu(j.currentTarget,x,e,ht)},children:n.jsx(tx,{size:16})})]})]}),n.jsx("p",{className:"muted clamp-2",style:{fontSize:13,margin:"10px 0 12px",minHeight:42},children:x.desc}),n.jsxs("div",{className:"row faint",style:{gap:14},children:[x.status==="draft"?n.jsx("span",{children:"尚未发布"}):n.jsxs(n.Fragment,{children:[n.jsxs("span",{children:["7 天 ",n.jsx("strong",{style:{color:"var(--text-1)"},children:x.stats.runs7d.toLocaleString()})," 次"]}),n.jsxs("span",{children:["满意度 ",n.jsxs("strong",{style:{color:"var(--text-1)"},children:x.stats.satisfaction==null?"—":[x.stats.satisfaction,"%"]})]})]}),n.jsx("span",{className:"grow"}),n.jsxs("span",{children:[(x.owner.split(" · ")[1]||x.owner)," · ",x.updatedAt]})]}),n.jsx("div",{className:"divider",style:{margin:"12px 0 10px"}}),n.jsxs("div",{className:"row",onClick:j=>j.stopPropagation(),children:[n.jsxs("button",{className:"btn sm",onClick:()=>e(`/apps/${x.id}`),children:[x.type==="simple"?n.jsx(lx,{size:13}):n.jsx(xj,{size:13}),x.type==="custom"?"打开工作区":"编排"]}),n.jsx("button",{className:"btn sm ghost",onClick:()=>e(x.type==="custom"?`/custom/${x.templateKey||"civil_plan"}/${x.id}`:x.type==="workflow"?`/workflow/${x.id}`:`/chat/${x.id}`),children:x.type==="custom"?"进入":"试用"}),n.jsx("span",{className:"grow"}),n.jsx("button",{className:"btn sm ghost icon","aria-label":"复制应用",onClick:()=>window.__hubDuplicateApp&&window.__hubDuplicateApp(x,ht),children:n.jsx(Hs,{size:14})})]})]},x.id))}),n.jsx(WC,{open:y,onClose:()=>g(!1)})]})}const UC={"app-report":["2026 年储能行业竞争格局分析","华东区域 Q3 经营分析","工商业储能政策梳理"],"app-contract":["《年度框架采购合同-华东》审校","《技术服务协议-某园区》审校"],"app-service":["E07 报警怎么处理","退货运费"],"app-policy":["出差深圳住宿标准","年假可以跨年吗"]};function XC(){const{appId:e=""}=xl(),s=Wr(e)??an[0],[i,a]=k.useState(0);window.__hubChatGen=window.__hubChatGen||{};if(s)window.__hubChatGen[s.id]=i;const[hist,setHist]=k.useState([]);k.useEffect(()=>{let on=!0;if(!s||s.type==="workflow"||s.type==="custom")return()=>{on=!1};(window.__hubLoadChats?window.__hubLoadChats(s.id):Promise.resolve([])).then(list=>{on&&setHist(list||[])});return()=>{on=!1}},[s&&s.id,i]);if(s&&s.type==="custom")return n.jsx(u2,{to:`/custom/${s.templateKey||"civil_plan"}/${s.id}`,replace:!0});if(s&&s.type==="workflow")return n.jsx(u2,{to:`/workflow/${s.id}`,replace:!0});return n.jsxs("div",{style:{display:"flex",height:"100%"},children:[n.jsxs("aside",{className:"sub-side",style:{width:248},children:[n.jsxs(Qr,{className:"back",to:"/workbench",children:[n.jsx(La,{size:14}),"工作台"]}),n.jsxs("div",{className:"row",style:{padding:"0 6px 12px",alignItems:"flex-start"},children:[n.jsx(On,{icon:s.icon,color:s.color}),n.jsxs("div",{className:"grow",children:[n.jsx("strong",{style:{display:"block"},children:s.name}),n.jsx("span",{className:"faint",children:s.owner})]})]}),n.jsx("p",{className:"faint",style:{padding:"0 6px 12px"},children:s.desc}),n.jsxs("button",{className:"btn",style:{margin:"0 4px 12px"},onClick:()=>a(o=>o+1),children:[n.jsx(Cj,{size:15}),"新对话"]}),n.jsx("div",{className:"faint",style:{padding:"0 6px 4px"},children:"历史记录"}),(hist.length?hist:(UC[s.id]||["还没有对话"])).map((o,c)=>n.jsx("button",{className:`sub-link ${c===0&&i===0?"active":""}`,style:{fontSize:13},children:n.jsx("span",{className:"ellipsis",children:o})},o))]}),n.jsxs("section",{style:{flex:1,minWidth:0,display:"flex",flexDirection:"column"},children:[n.jsxs("div",{className:"row",style:{padding:"12px 20px",borderBottom:"1px solid var(--border)"},children:[n.jsx("strong",{children:s.name}),n.jsx(le,{tone:jt[s.type].color,children:jt[s.type].tag}),s.version?n.jsxs("span",{className:"faint",children:["线上 ",s.version]}):n.jsx(le,{tone:"orange",children:"草稿预览"}),n.jsx("span",{className:"grow"}),n.jsxs(Qr,{to:`/apps/${s.id}`,className:"btn sm ghost",children:[n.jsx(Rj,{size:13}),"编排"]})]}),n.jsx("div",{style:{flex:1,minHeight:0},children:s.id==="app-report"?n.jsx(QC,{app:s}):s.id==="app-contract"?n.jsx(GC,{app:s}):n.jsx(nf,{app:s})},`${s.id}-${i}`)]})]})}function $d(e,s,i){const[a,o]=k.useState(0),c=k.useRef(i);return c.current=i,k.useEffect(()=>{if(!s)return;o(0);let d=0;const f=window.setInterval(()=>{d+=1,o(d),d>=e.length&&(window.clearInterval(f),window.setTimeout(()=>c.current(),300))},700);return()=>window.clearInterval(f)},[s,e.length]),a}function Dd({names:e,n:s}){return n.jsx("div",{className:"col",style:{gap:6},children:e.map((i,a)=>n.jsxs("div",{className:"row",style:{fontSize:13,color:a<s?"var(--text-1)":"var(--text-4)"},children:[a<s?n.jsx(fn,{size:14,color:"#12b76a"}):a===s?n.jsx(jr,{size:14,className:"spin",color:"#3370ff"}):n.jsx("span",{style:{width:14}}),i]},i))})}function Ds({app:e,children:s}){return n.jsxs("div",{className:"msg",children:[n.jsx("span",{className:"who",style:{background:e.color},children:n.jsx(Kt,{name:e.icon,size:16})}),n.jsx("div",{style:{flex:1,minWidth:0,maxWidth:820},children:s})]})}function Fd({children:e}){return n.jsxs("div",{className:"msg user",children:[n.jsx("span",{className:"who",style:{background:"#ffd8b5",color:"#93370d",fontSize:13,fontWeight:600},children:"周"}),n.jsx("div",{className:"bubble",children:e})]})}const j0=["行业概况与 2026 年装机预测","竞争格局：集成商、电芯厂与新进入者","价格与毛利趋势","对公司的机会与建议"],YC=`# 2026 年储能行业竞争格局分析

## 一、行业概况与 2026 年装机预测
2026 年国内新型储能新增装机预计达 **68 GWh**，同比增长约 35%，其中工商业储能占比由 12% 提升至 18%。[1] 驱动因素主要是分时电价峰谷差扩大与容量电价机制落地。[2]

## 二、竞争格局
| 梯队 | 代表企业 | 市场份额 | 核心优势 |
|---|---|---|---|
| 第一梯队 | 头部电芯厂系集成商 | 约 45% | 电芯成本与产能 |
| 第二梯队 | 专业集成商 | 约 30% | 系统设计与渠道 |
| 新进入者 | 光伏逆变器厂商 | 约 15% | 光储一体方案 |

行业集中度持续提升，CR5 由 2025 年的 52% 升至 58%。[3]

## 三、价格与毛利趋势
系统均价降至 **0.62 元/Wh**，较 2025 年下降 18%；集成环节毛利率承压，普遍在 12%–16% 区间。[1]

## 四、对公司的机会与建议
1. 聚焦工商业场景，以「设备 + 能效运营」提升单客价值；
2. 与电芯厂签订长协锁定成本；
3. 在华东、华南建设区域服务中心，把售后响应控制在 24 小时内。`;function QC({app:e}){const s=Je(),[i,a]=k.useState(0),[o,c]=k.useState("2026 年储能行业竞争格局"),[d,f]=k.useState(""),p=k.useRef(null),y=["理解需求","检索行业研究库（召回 14 条）","联网搜索最新动态（6 条）","生成大纲"],g=j0.map((j,w)=>`撰写第 ${w+1} 章：${j}`).concat(["合并全文与参考文献","导出 Word"]),m=$d(y,i===1,()=>a(2)),x=$d(g,i===3,()=>a(4));return k.useEffect(()=>{var j;(j=p.current)==null||j.scrollTo({top:p.current.scrollHeight,behavior:"smooth"})},[i,m,x]),n.jsxs("div",{className:"chat",children:[n.jsxs("div",{className:"chat-scroll",ref:p,children:[n.jsxs(Ds,{app:e,children:[n.jsx("div",{className:"bubble",style:{maxWidth:"100%"},children:e.opening}),i===0?n.jsxs("div",{className:"card pad",style:{marginTop:10,maxWidth:520},children:[n.jsxs("div",{className:"row",style:{marginBottom:12},children:[n.jsx(Wn,{size:16,color:"var(--primary)"}),n.jsx("strong",{children:"报告需求"})]}),n.jsx(ae,{label:"报告主题",required:!0,children:n.jsx("input",{className:"input",value:o,onChange:j=>c(j.target.value)})}),n.jsxs("div",{className:"form-grid",children:[n.jsx(ae,{label:"读者",required:!0,children:n.jsxs("select",{className:"select",children:[n.jsx("option",{children:"公司管理层"}),n.jsx("option",{children:"业务部门"}),n.jsx("option",{children:"外部客户"})]})}),n.jsx(ae,{label:"篇幅",required:!0,children:n.jsxs("select",{className:"select",children:[n.jsx("option",{children:"约 6000 字"}),n.jsx("option",{children:"约 3000 字"}),n.jsx("option",{children:"约 10000 字"})]})})]}),n.jsxs("div",{className:"row form-item",children:[n.jsx("span",{className:"grow",children:"联网补充最新动态"}),n.jsx(Pe,{on:!0,onChange:()=>{},label:"联网"})]}),n.jsx("button",{className:"btn primary",style:{width:"100%"},onClick:()=>a(1),children:"提交"})]}):null]}),i>=1?n.jsxs(Fd,{children:["主题：",o,"；读者：公司管理层；篇幅：约 6000 字；联网补充：是"]}):null,i>=1?n.jsxs(Ds,{app:e,children:[n.jsx("div",{className:"bubble",style:{maxWidth:"100%"},children:i===1?n.jsx(Dd,{names:y,n:m}):n.jsxs(n.Fragment,{children:[n.jsxs("div",{style:{marginBottom:8},children:["基于 ",n.jsx("strong",{children:"14 篇研报"})," 与 ",n.jsx("strong",{children:"6 条近期公开信息"}),"，建议大纲如下："]}),n.jsx("ol",{style:{margin:0,paddingLeft:20,lineHeight:1.9},children:j0.map(j=>n.jsx("li",{children:j},j))})]})}),i===2?n.jsxs("div",{className:"card pad",style:{marginTop:10,maxWidth:560},children:[n.jsx("textarea",{className:"textarea",style:{minHeight:56},placeholder:"可选：补充要求，例如「第二章加入海外市场对比」",value:d,onChange:j=>f(j.target.value)}),n.jsxs("div",{className:"row",style:{marginTop:10},children:[n.jsxs("button",{className:"btn primary",onClick:()=>a(3),children:[n.jsx(fn,{size:15}),"确认，开始撰写"]}),n.jsx("button",{className:"btn",onClick:()=>{a(1),s("正在按补充要求重新生成大纲")},children:"修改后重新生成"})]})]}):null]}):null,i>=3?n.jsxs(Fd,{children:["确认大纲，开始撰写",d?`（${d}）`:""]}):null,i>=3?n.jsx(Ds,{app:e,children:i===3?n.jsxs("div",{className:"bubble",style:{maxWidth:"100%"},children:[n.jsxs("div",{className:"row",style:{marginBottom:10},children:[n.jsx("strong",{className:"grow",children:"正在撰写"}),n.jsxs("span",{className:"faint",children:[Math.min(x,g.length)," / ",g.length]})]}),n.jsx("div",{className:"progress",style:{marginBottom:12},children:n.jsx("i",{style:{width:`${x/g.length*100}%`}})}),n.jsx(Dd,{names:g,n:x})]}):n.jsxs("div",{className:"card",style:{overflow:"hidden"},children:[n.jsxs("div",{className:"row",style:{padding:"10px 16px",borderBottom:"1px solid var(--border)",background:"var(--bg-soft)"},children:[n.jsx(Wn,{size:16,color:"var(--primary)"}),n.jsx("strong",{className:"grow",children:"2026储能行业竞争格局.docx"}),n.jsx("span",{className:"faint",children:"6,240 字 · 14 条引用 · 用时 2 分 18 秒"})]}),n.jsx("div",{style:{padding:"8px 24px 16px",maxHeight:520,overflow:"auto"},children:n.jsx(bx,{text:YC})}),n.jsxs("div",{className:"row wrap",style:{padding:"10px 16px",borderTop:"1px solid var(--border)"},children:[n.jsxs("button",{className:"btn primary sm",onClick:()=>s("已下载 2026储能行业竞争格局.docx"),children:[n.jsx(Ia,{size:14}),"下载 Word"]}),n.jsxs("button",{className:"btn sm",onClick:()=>s("已复制全文"),children:[n.jsx(Hs,{size:14}),"复制"]}),n.jsx("span",{className:"grow"}),n.jsx("span",{className:"faint",children:"引用："}),["[1] 高工储能 2026 年度报告","[2] 发改委分时电价通知","[3] 某券商行业深度"].map(j=>n.jsx("span",{className:"cite",children:j},j))]})]})}):null]}),n.jsxs("div",{className:"composer",style:{opacity:i===4?1:.6},children:[n.jsx("textarea",{rows:1,disabled:i!==4,placeholder:i===4?"继续修改，例如「第三章补充海外价格对比」":"请先完成上方的交互步骤"}),n.jsx("button",{className:"btn primary icon",disabled:!0,"aria-label":"发送",children:n.jsx(Da,{size:15})})]})]})}const KC=[{level:"高",clause:"第 9.2 条 违约责任",quote:"乙方逾期交货的，每日按合同总额 0.05% 支付违约金，上限为合同总额的 5%。",issue:"违约金上限 5% 低于公司采购红线（≥ 10%），无法覆盖停产损失。",fix:"将上限调整为合同总额的 10%，并增加「逾期超过 30 日甲方有权解除合同」。",ref:"采购合同条款红线 · 第 3 条"},{level:"高",clause:"第 5.4 条 价格调整",quote:"如原材料价格波动超过 5%，乙方有权调整供货价格。",issue:"单方调价权且无上限，与框架合同「年度锁价」原则冲突。",fix:"改为「双方协商一致后调整，单次调整幅度不超过 3%，每年不超过一次」。",ref:"历史审校意见 · 2025-华东-017"},{level:"中",clause:"第 12 条 争议解决",quote:"争议提交乙方所在地人民法院诉讼解决。",issue:"管辖地约定于对方所在地，增加诉讼成本。",fix:"改为甲方所在地人民法院，或约定杭州仲裁委员会仲裁。",ref:"标准采购合同模板 V4 · 第 12 条"},{level:"低",clause:"第 3.1 条 交付地点",quote:"交付至甲方指定仓库。",issue:"未明确仓库地址与卸货责任。",fix:"补充具体地址，并约定卸货费用由乙方承担。",ref:"标准采购合同模板 V4 · 第 3 条"}];function GC({app:e}){const s=Je(),[i,a]=k.useState(0),o=["解析合同文本（18 页 · 42 个条款）","提取合同要素","识别合同类型：采购合同","检索采购条款库（命中 26 条）","逐条比对与风险分级","高风险 → 已通知法务负责人"],c=$d(o,i===1,()=>a(2)),d=f=>f==="高"?"red":f==="中"?"orange":"";return n.jsxs("div",{className:"chat",children:[n.jsxs("div",{className:"chat-scroll",children:[n.jsxs(Ds,{app:e,children:[n.jsx("div",{className:"bubble",style:{maxWidth:"100%"},children:e.opening}),i===0?n.jsxs("label",{className:"upload-zone",style:{marginTop:10,maxWidth:520},onClick:()=>a(1),children:[n.jsx(ma,{size:28,color:"var(--primary)"}),n.jsx("strong",{style:{color:"var(--text-1)"},children:"上传合同文件"}),n.jsx("span",{children:"PDF / DOCX，支持扫描件 · 点击使用示例《年度框架采购合同-华东.pdf》"})]}):null]}),i>=1?n.jsx(Fd,{children:"📎 年度框架采购合同-华东.pdf（2.1 MB）"}):null,i===1?n.jsx(Ds,{app:e,children:n.jsx("div",{className:"bubble",style:{maxWidth:"100%"},children:n.jsx(Dd,{names:o,n:c})})}):null,i>=2?n.jsx(Ds,{app:e,children:n.jsxs("div",{className:"card",style:{overflow:"hidden"},children:[n.jsxs("div",{className:"row",style:{padding:"12px 16px",borderBottom:"1px solid var(--border)",background:"var(--bg-soft)"},children:[n.jsx(Bs,{size:16,color:"#f04438"}),n.jsx("strong",{className:"grow",children:"审校结论：发现 2 项高风险，建议修改后签署"}),n.jsx(le,{tone:"red",children:"高 2"}),n.jsx(le,{tone:"orange",children:"中 1"}),n.jsx(le,{children:"低 1"})]}),n.jsxs("div",{style:{padding:16},children:[n.jsxs("div",{className:"grid c4",style:{gap:12,fontSize:13,marginBottom:16},children:[n.jsxs("div",{children:[n.jsx("div",{className:"faint",children:"合同类型"}),"年度框架采购合同"]}),n.jsxs("div",{children:[n.jsx("div",{className:"faint",children:"相对方"}),"华东某电芯供应商"]}),n.jsxs("div",{children:[n.jsx("div",{className:"faint",children:"合同金额"}),"¥ 3,860,000（含税）"]}),n.jsxs("div",{children:[n.jsx("div",{className:"faint",children:"期限"}),"2026-11 至 2027-10"]})]}),n.jsx("div",{className:"col",style:{gap:10},children:KC.map(f=>n.jsxs("div",{className:"chunk-card",style:{borderLeft:`3px solid ${f.level==="高"?"#f04438":f.level==="中"?"#f79009":"#d0d5dd"}`},children:[n.jsxs("div",{className:"row",style:{marginBottom:6},children:[n.jsxs(le,{tone:d(f.level),children:[f.level,"风险"]}),n.jsx("strong",{children:f.clause}),n.jsx("span",{className:"grow"}),n.jsxs("span",{className:"cite",children:["依据：",f.ref]})]}),n.jsxs("div",{style:{fontSize:13,color:"var(--text-3)",background:"var(--bg-soft)",padding:"6px 10px",borderRadius:6},children:["原文：",f.quote]}),n.jsxs("div",{style:{fontSize:13,marginTop:6},children:[n.jsx("strong",{children:"问题："}),f.issue]}),n.jsxs("div",{style:{fontSize:13,marginTop:4,color:"#039855"},children:[n.jsx("strong",{children:"建议："}),f.fix]})]},f.clause))})]}),n.jsxs("div",{className:"row",style:{padding:"10px 16px",borderTop:"1px solid var(--border)"},children:[n.jsxs("button",{className:"btn primary sm",onClick:()=>s("已生成带修订痕迹的 Word"),children:[n.jsx(Ia,{size:14}),"导出修订版 Word"]}),n.jsxs("button",{className:"btn sm",onClick:()=>s("已发起法务复核"),children:[n.jsx(Y2,{size:14}),"提交法务复核"]}),n.jsx("span",{className:"grow"}),n.jsx("span",{className:"faint",children:"AI 审校仅供参考，签署前须经法务确认"})]})]})}):null]}),n.jsxs("div",{className:"composer",children:[n.jsx("textarea",{rows:1,placeholder:"追问，例如「第 5.4 条有没有更温和的改法」"}),n.jsx("button",{className:"btn primary icon",disabled:!0,"aria-label":"发送",children:n.jsx(Da,{size:15})})]})]})}const ZC={size:300,overlap:40,headingLevel:2,separators:["\\n\\n"],parentSize:260,childSize:90,injectTitle:!0,headerAsContext:!0,rowsPerChunk:1},w1="\x3C!-- page -->";function Ji(e){return e.replaceAll(w1,"").replace(/\n{3,}/g,`

`).trim()}function JC(e){var s;return((s=e.match(/^#\s+(.+)$/m))==null?void 0:s[1])??"未命名文档"}function pd(e,s){const i=[],a=[];let o=[];const c=()=>{const d=o.join(`
`).trim();d&&i.push({path:[...a],body:d}),o=[]};for(const d of Ji(e).split(`
`)){const f=d.match(/^(#{1,6})\s+(.+)$/);if(f&&f[1].length<=s){c();const p=f[1].length;a.length=p-1,a[p-1]=f[2];continue}if(f){o.push(f[2]);continue}o.push(d)}return c(),i}function md(e,s){const i=e.split(/\n\s*\n/).map(c=>c.trim()).filter(Boolean),a=[];let o="";for(const c of i){if(c.length>s){o&&(a.push(o),o=""),a.push(...fa(c,s,0));continue}o&&o.length+c.length+2>s?(a.push(o),o=c):o=o?`${o}

${c}`:c}return o&&a.push(o),a}function fa(e,s,i){const a=Math.max(1,s-Math.min(i,s-1)),o=[];for(let c=0;c<e.length&&(o.push(e.slice(c,c+s).trim()),!(c+s>=e.length));c+=a);return o.filter(Boolean)}function w0(e,s,i){return{title:e,content:i?`【${e}】
${s}`:s}}function eE(e){return e.replace(/\\n/g,`
`).replace(/\\t/g,"	")}function k1(e,s,i){const a=JC(s);switch(e){case"auto":return pd(s,3).flatMap(o=>md(o.body,i.size).map(c=>w0([a,...o.path.slice(1)].filter(Boolean).join(" > "),c,i.injectTitle)));case"heading":return pd(s,i.headingLevel).flatMap(o=>{const c=o.path.filter(Boolean).join(" > ")||a;return md(o.body,Math.max(i.size,200)).map(d=>w0(c,d,i.injectTitle))});case"separator":{const o=i.separators.map(eE).filter(Boolean);if(!o.length)return[{content:Ji(s)}];const c=new RegExp(o.map(d=>d.startsWith("re:")?d.slice(3):d.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|"),"g");return Ji(s).split(c).map(d=>d.replace(/^#+\s*/gm,"").trim()).filter(Boolean).flatMap(d=>d.length>i.size?fa(d,i.size,0):[d]).map(d=>({content:d}))}case"fixed":return fa(Ji(s).replace(/^#+\s*/gm,""),i.size,i.overlap).map(o=>({content:o}));case"parent_child":{const o=Ji(s).replace(/^#+\s*/gm,"");return md(o,i.parentSize).map(c=>({content:c,children:fa(c.replace(/\n+/g," "),i.childSize,Math.min(i.overlap,40))}))}case"semantic":return pd(s,2).map(o=>({title:`主题：${o.path[1]??o.path[0]??a}`,content:o.body}));case"qa":return ew.map(o=>({q:o.q,content:o.a}));case"page":return s.split(w1).map((o,c)=>({page:c+1,title:`第 ${c+1} 页`,content:o.replace(/^#+\s*/gm,"").trim()}));case"table_row":{const[o,...c]=s.trim().split(`
`).map(f=>f.split(",")),d=[];for(let f=0;f<c.length;f+=i.rowsPerChunk){const p=c.slice(f,f+i.rowsPerChunk),y=p.map(g=>i.headerAsContext?o.map((m,x)=>`${m}：${g[x]??""}`).join("；"):g.join(" | ")).join(`
`);d.push({title:`第 ${f+2}${p.length>1?`–${f+1+p.length}`:""} 行`,content:y})}return d}default:return[]}}function tE(e){return Math.round(e.length*.7)}const ha=[{id:"f1",name:"售后服务政策 V2.1.docx",size:"86 KB",kind:"doc",recommend:"heading",why:"检测到 4 个章节标题、8 个条款"},{id:"f2",name:"产品参数与价格表.xlsx",size:"24 KB",kind:"table",recommend:"table_row",why:"检测到表格结构，共 5 列"},{id:"f3",name:"经销商常见问题汇编.pdf",size:"1.4 MB",kind:"doc",recommend:"qa",why:"检测到大量「问：/答：」句式"}],nE=[{key:"file",name:"本地文件",icon:ma,dev:"ready"},{key:"web",name:"网页链接",icon:ti,dev:"todo"},{key:"text",name:"自定义文本",icon:mx,dev:"todo"},{key:"qa",name:"问答对导入",icon:hx,dev:"todo"},{key:"feishu",name:"飞书文档",icon:Kd,dev:"todo"},{key:"api",name:"API 导入",icon:Tj,dev:"partial"}],k0=[{label:"空行",value:"\\n\\n"},{label:"换行",value:"\\n"},{label:"句号 。",value:"。"},{label:"「第X条」",value:"re:(?=第[一二三四五六七八九十百]+条)"},{label:"二级标题 ##",value:"## "},{label:"分号 ；",value:"；"}];function rE(){const{kbId:e=""}=xl(),s=Ws(e)??Ws("kb-product"),i=Zt(),a=Je(),[o,c]=k.useState(1),[d,f]=k.useState("file"),[p,y]=k.useState(ha),[g,m]=k.useState(ha[0].id),[x,j]=k.useState(()=>Object.fromEntries(ha.map(z=>[z.id,{method:z.recommend,params:{...ZC}}]))),[w,E]=k.useState({question:!0,summary:!1,meta:!0,ocr:!0,cleanHeader:!0}),C=p.find(z=>z.id===g)??p[0],b=C?x[C.id]:void 0,M=z=>C&&j(A=>({...A,[C.id]:{...A[C.id],...z}})),S=z=>b&&M({params:{...b.params,...z}});return n.jsxs("div",{style:{display:"flex",flexDirection:"column",height:"100%"},children:[n.jsxs("div",{className:"topbar",children:[n.jsxs("button",{className:"btn ghost sm",onClick:()=>i(`/knowledge/${s.id}`),children:[n.jsx(La,{size:15}),s.name]}),n.jsx("span",{className:"title",children:"导入数据"}),n.jsx("span",{className:"grow"}),n.jsx("div",{className:"steps",children:["选择数据源","数据处理与预览","确认导入"].map((z,A)=>n.jsxs("div",{className:"row",style:{gap:8},children:[A?n.jsx("span",{className:"step-line"}):null,n.jsxs("div",{className:`step ${o===A+1?"active":o>A+1?"done":""}`,children:[n.jsx("span",{className:"n",children:o>A+1?n.jsx(Z0,{size:13}):A+1}),z]})]},z))}),n.jsx("span",{className:"grow"}),o>1&&o<4?n.jsx("button",{className:"btn",onClick:()=>c(o-1),children:"上一步"}):null,o===1?n.jsx("button",{className:"btn primary",disabled:!p.length,onClick:()=>c(2),children:"下一步"}):null,o===2?n.jsx("button",{className:"btn primary",onClick:()=>c(3),children:"下一步"}):null,o===3?n.jsx("button",{className:"btn primary",onClick:()=>c(4),children:"开始导入"}):null]}),o===1?n.jsx(sE,{source:d,setSource:f,files:p,setFiles:y}):null,o===2&&C&&b?n.jsx(iE,{files:p,file:C,cfg:b,configs:x,setActive:m,setCfg:M,setParam:S,applyAll:()=>{j(z=>Object.fromEntries(p.map(A=>[A.id,A.kind===C.kind?{...b}:z[A.id]]))),a("已应用到同类型的全部文件")},enhance:w,setEnhance:E}):null,o>=3?n.jsx(oE,{files:p,configs:x,enhance:w,running:o===4,onDone:()=>{a("导入完成，3 个文件已可检索"),i(`/knowledge/${s.id}`)}}):null]})}function sE({source:e,setSource:s,files:i,setFiles:a}){return n.jsxs("div",{className:"page",style:{maxWidth:980,margin:"0 auto",width:"100%"},children:[n.jsx("div",{className:"grid",style:{gridTemplateColumns:"repeat(6, 1fr)",gap:10},children:nE.map(({key:o,name:c,icon:d,dev:f})=>n.jsxs("button",{className:`method-card ${e===o?"active":""}`,style:{flexDirection:"column",alignItems:"center",padding:14},onClick:()=>s(o),children:[n.jsx(d,{size:22,color:"var(--primary)"}),n.jsx("h4",{children:c}),n.jsx(De,{s:f})]},o))}),n.jsxs("div",{style:{marginTop:20},children:[e==="file"?n.jsxs(n.Fragment,{children:[n.jsxs("label",{className:"upload-zone",onClick:()=>a(ha),children:[n.jsx(ma,{size:30,color:"var(--primary)"}),n.jsx("strong",{style:{color:"var(--text-1)"},children:"点击或拖拽文件到此处上传"}),n.jsx("span",{children:"支持 PDF、DOCX、PPTX、MD、TXT、HTML、XLSX、CSV、PNG/JPG，单文件 ≤ 100MB，单次 ≤ 50 个"})]}),n.jsx("div",{className:"col",style:{marginTop:16,gap:8},children:i.map(o=>n.jsxs("div",{className:"card row",style:{padding:"10px 14px"},children:[o.kind==="table"?n.jsx($a,{size:18,color:"#12b76a"}):n.jsx(Wn,{size:18,color:"#3370ff"}),n.jsxs("div",{className:"grow",children:[n.jsx("div",{style:{fontWeight:500},children:o.name}),n.jsxs("div",{className:"faint",children:[o.size," · ",o.why]})]}),n.jsxs(le,{tone:"green",children:[n.jsx(fn,{size:12}),"上传完成"]}),n.jsx("button",{className:"btn ghost sm icon","aria-label":"移除",onClick:()=>a(i.filter(c=>c.id!==o.id)),children:n.jsx(Yn,{size:14})})]},o.id))})]}):null,e==="web"?n.jsxs("div",{className:"card pad",children:[n.jsx(ae,{label:"网页地址",required:!0,hint:"每行一个，最多 50 个",children:n.jsx("textarea",{className:"textarea",defaultValue:`https://help.example.com/docs/es-200
https://help.example.com/docs/pv-5k`})}),n.jsxs("div",{className:"form-grid",children:[n.jsx(ae,{label:"抓取范围",children:n.jsxs("select",{className:"select",children:[n.jsx("option",{children:"仅当前页面"}),n.jsx("option",{children:"当前页及同目录子页面（深度 2）"}),n.jsx("option",{children:"整个站点（按 sitemap）"})]})}),n.jsx(ae,{label:"正文选择器",hint:"可选",children:n.jsx("input",{className:"input",placeholder:"例如 article .content"})})]}),n.jsxs("div",{className:"row",children:[n.jsxs("span",{className:"grow",children:["定时同步",n.jsx("div",{className:"faint",children:"每天 02:00 检测页面变化并增量更新"})]}),n.jsx(Pe,{on:!0,onChange:()=>{},label:"定时同步"})]})]}):null,e==="text"?n.jsxs("div",{className:"card pad",children:[n.jsx(ae,{label:"标题",required:!0,children:n.jsx("input",{className:"input",placeholder:"例如：新品上市统一口径"})}),n.jsx(ae,{label:"内容",required:!0,children:n.jsx("textarea",{className:"textarea",style:{minHeight:220},placeholder:"粘贴或输入文本，支持 Markdown"})})]}):null,e==="qa"?n.jsxs("div",{className:"card pad",children:[n.jsx("p",{className:"muted",style:{marginBottom:12},children:"上传含「问题」「答案」两列的 CSV / Excel。每行直接作为一个问答分块，不再切分；可选第三列「相似问法」作为额外索引。"}),n.jsx("div",{className:"code-block",children:`问题,答案,相似问法
退货运费谁承担？,7 日内无理由退货由客户承担…,退货要钱吗|退货邮费
储能柜保修多久？,整机 5 年，电芯 10 年或 6000 次…,质保几年`}),n.jsxs("button",{className:"btn",style:{marginTop:12},children:[n.jsx(ma,{size:15}),"选择文件"]}),n.jsx("button",{className:"btn ghost",style:{marginTop:12},children:"下载模板"})]}):null,e==="feishu"?n.jsxs("div",{className:"card pad",children:[n.jsx(ae,{label:"飞书知识空间",children:n.jsx("select",{className:"select",children:n.jsx("option",{children:"产品中心 / 帮助文档"})})}),n.jsx(ae,{label:"同步范围",children:n.jsx("div",{className:"col",children:["ES-200 产品说明","PV-5K 安装指南","售后 FAQ（持续更新）"].map(o=>n.jsxs("label",{className:"row",children:[n.jsx("input",{type:"checkbox",defaultChecked:!0}),o]},o))})}),n.jsx("p",{className:"faint",children:"文档变更后自动重新切块，保留原有自定义索引。"})]}):null,e==="api"?n.jsxs("div",{className:"card pad",children:[n.jsx("p",{className:"muted",style:{marginBottom:12},children:"业务系统可通过 API 推送数据，切块参数与界面一致。"}),n.jsx("div",{className:"code-block",children:`curl -X POST https://ai.example.com/api/v1/knowledge-bases/kb-product/collections \\
  -H "Authorization: Bearer $TOKEN" \\
  -F file=@售后服务政策.docx \\
  -F 'chunk={"method":"heading","heading_level":2,"max_size":500}' \\
  -F 'enhance={"question_index":true}'`})]}):null]})]})}function iE({files:e,file:s,cfg:i,configs:a,setActive:o,setCfg:c,setParam:d,applyAll:f,enhance:p,setEnhance:y}){const[g,m]=k.useState(""),x=s.kind==="table"?Nx:kx,j=k.useMemo(()=>k1(i.method,x,i.params),[i,x]),w=j.map(R=>{var V;return R.content.length+(((V=R.q)==null?void 0:V.length)??0)}),E=w.length?Math.round(w.reduce((R,V)=>R+V,0)/w.length):0,C=w.length?Math.max(...w):0,b=w.filter(R=>R<40).length,M=rl.find(R=>R.key===i.method),S=i.params,z=R=>s.kind==="table"?["table_row","fixed","qa"].includes(R):R!=="table_row",A=R=>d({separators:S.separators.includes(R)?S.separators.filter(V=>V!==R):[...S.separators,R]}),[I,O]=k.useState(!1);return k.useEffect(()=>{O(!0);const R=window.setTimeout(()=>O(!1),250);return()=>window.clearTimeout(R)},[j]),n.jsxs("div",{style:{flex:1,display:"flex",minHeight:0},children:[n.jsxs("div",{style:{width:460,flex:"none",borderRight:"1px solid var(--border)",overflow:"auto",padding:20},children:[n.jsxs("div",{className:"field-label",children:["文件",n.jsx("span",{className:"hint",children:"每个文件可单独设置"})]}),n.jsx("div",{className:"col",style:{gap:6,marginBottom:18},children:e.map(R=>n.jsxs("button",{className:`sub-link ${R.id===s.id?"active":""}`,style:{border:"1px solid var(--border)"},onClick:()=>o(R.id),children:[R.kind==="table"?n.jsx($a,{size:16}):n.jsx(Wn,{size:16}),n.jsx("span",{className:"grow ellipsis",children:R.name}),n.jsx(le,{tone:R.id===s.id?"blue":"",children:Vs[a[R.id].method]})]},R.id))}),n.jsxs("div",{className:"field-label",children:["切块方式",n.jsxs("span",{className:"hint",children:["推荐：",Vs[s.recommend],"（",s.why,"）"]})]}),n.jsx("div",{className:"grid c2",style:{gap:8,marginBottom:18},children:rl.map(R=>{const V=z(R.key);return n.jsxs("button",{disabled:!V,title:V?R.desc:"不适用于当前文件类型",className:`method-card ${i.method===R.key?"active":""}`,style:{padding:10,opacity:V?1:.4,cursor:V?"pointer":"not-allowed"},onClick:()=>c({method:R.key}),children:[n.jsx("span",{style:{color:"var(--primary)",marginTop:1},children:n.jsx(Kt,{name:R.icon,size:16})}),n.jsxs("div",{children:[n.jsxs("h4",{style:{fontSize:13},children:[R.name,R.key===s.recommend?n.jsx(le,{tone:"green",children:"推荐"}):null,R.needsLlm?n.jsx(le,{tone:"purple",children:"LLM"}):null]}),n.jsx("p",{children:R.bestFor}),n.jsx(De,{s:R.backend})]})]},R.key)})}),n.jsxs("div",{className:"card pad",style:{background:"var(--bg-soft)"},children:[n.jsx("div",{className:"row",style:{marginBottom:12},children:n.jsxs("strong",{className:"grow",children:[M.name," · 参数"]})}),n.jsx("p",{className:"faint",style:{marginTop:-6,marginBottom:12},children:M.desc}),i.method==="auto"?n.jsx(n.Fragment,{children:n.jsx(ae,{label:"块大小",hint:"字",children:n.jsx(rt,{value:S.size,min:100,max:1e3,step:50,onChange:R=>d({size:R})})})}):null,i.method==="heading"?n.jsxs(n.Fragment,{children:[n.jsx(ae,{label:"按哪一级标题切分",children:n.jsx("div",{className:"seg",children:[1,2,3].map(R=>n.jsxs("button",{className:S.headingLevel===R?"active":"",onClick:()=>d({headingLevel:R}),children:["H",R," 及以上"]},R))})}),n.jsx(ae,{label:"单块超长时继续切分",hint:"字",children:n.jsx(rt,{value:S.size,min:200,max:1500,step:50,onChange:R=>d({size:R})})})]}):null,i.method==="separator"?n.jsxs(n.Fragment,{children:[n.jsxs(ae,{label:"分隔符",hint:"可多选，按任一切分",children:[n.jsxs("div",{className:"row wrap",style:{gap:6},children:[k0.map(R=>n.jsxs("button",{className:`tag ${S.separators.includes(R.value)?"blue":""}`,style:{cursor:"pointer",height:26},onClick:()=>A(R.value),children:[S.separators.includes(R.value)?n.jsx(Z0,{size:12}):null,R.label]},R.value)),S.separators.filter(R=>!k0.some(V=>V.value===R)).map(R=>n.jsxs("button",{className:"tag blue",style:{height:26},onClick:()=>A(R),children:[R,n.jsx(Yn,{size:11})]},R))]}),n.jsxs("div",{className:"row",style:{marginTop:8},children:[n.jsx("input",{className:"input sm",placeholder:"自定义，如 ###、---，正则以 re: 开头",value:g,onChange:R=>m(R.target.value)}),n.jsxs("button",{className:"btn sm",onClick:()=>{g&&(d({separators:[...S.separators,g]}),m(""))},children:[n.jsx(ot,{size:13}),"添加"]})]})]}),n.jsx(ae,{label:"单块最大长度",hint:"字",children:n.jsx(rt,{value:S.size,min:100,max:1500,step:50,onChange:R=>d({size:R})})})]}):null,i.method==="fixed"?n.jsxs(n.Fragment,{children:[n.jsx(ae,{label:"块大小",hint:"字",children:n.jsx(rt,{value:S.size,min:50,max:1e3,step:10,onChange:R=>d({size:R})})}),n.jsx(ae,{label:"重叠长度",hint:"字",children:n.jsx(rt,{value:S.overlap,min:0,max:200,step:10,onChange:R=>d({overlap:R})})})]}):null,i.method==="parent_child"?n.jsxs(n.Fragment,{children:[n.jsx(ae,{label:"父块大小",hint:"返回给模型的上下文",children:n.jsx(rt,{value:S.parentSize,min:150,max:2e3,step:50,onChange:R=>d({parentSize:R})})}),n.jsx(ae,{label:"子块大小",hint:"用于向量匹配",children:n.jsx(rt,{value:S.childSize,min:40,max:500,step:10,onChange:R=>d({childSize:Math.min(R,S.parentSize-50)})})})]}):null,i.method==="semantic"||i.method==="qa"?n.jsxs(n.Fragment,{children:[n.jsx(ae,{label:"处理模型",children:n.jsx("select",{className:"select",children:Kr.filter(R=>R.type==="LLM").map(R=>n.jsx("option",{children:R.name},R.name))})}),i.method==="qa"?n.jsx(ae,{label:"拆分提示词",children:n.jsx("textarea",{className:"textarea",style:{minHeight:90,fontSize:13},defaultValue:`从文档中提取客户可能会问的问题，并给出完全依据原文的答案。
要求：问题口语化；答案不超过 120 字；不要编造原文没有的信息。`})}):null,n.jsxs("div",{className:"row faint",children:[n.jsx(Bs,{size:13,color:"#f79009"}),"预计消耗约 ",i.method==="qa"?"18k":"9k"," tokens，导入时间较长。语义分块会校验结果与原文逐字一致。"]})]}):null,i.method==="page"?n.jsx("p",{className:"faint",children:"每页一个分块，保留页码，召回时可定位到原文页。图片多的页面建议同时开启图片理解。"}):null,i.method==="table_row"?n.jsxs(n.Fragment,{children:[n.jsx(ae,{label:"每块行数",children:n.jsx(rt,{value:S.rowsPerChunk,min:1,max:5,onChange:R=>d({rowsPerChunk:R})})}),n.jsxs("div",{className:"row form-item",children:[n.jsxs("span",{className:"grow",children:["表头作为每行上下文",n.jsx("div",{className:"faint",children:"生成「型号：ES-200；功率：100 kW」形式，召回更准"})]}),n.jsx(Pe,{on:S.headerAsContext,onChange:R=>d({headerAsContext:R}),label:"表头上下文"})]})]}):null,["auto","heading"].includes(i.method)?n.jsxs("div",{className:"row",children:[n.jsxs("span",{className:"grow",children:["每块注入标题路径",n.jsx("div",{className:"faint",children:"让孤立的条款保留「第二章 退换货」等上下文"})]}),n.jsx(Pe,{on:S.injectTitle,onChange:R=>d({injectTitle:R}),label:"注入标题"})]}):null,n.jsx("button",{className:"btn sm ghost",style:{marginTop:10,color:"var(--primary)"},onClick:f,children:"应用到同类型的全部文件"})]}),n.jsx("div",{className:"field-label",style:{marginTop:18},children:"处理增强"}),n.jsx("div",{className:"col",style:{gap:10},children:[["question","问题索引","每块生成 3–5 个问法作为额外索引","todo"],["summary","摘要索引","长分块增加一条摘要向量","todo"],["meta","元数据抽取","时间、版本、主体、负责人","ready"],["ocr","图片理解","OCR 识别文字，图表生成描述","ready"],["cleanHeader","去除页眉页脚与页码","避免重复噪音进入分块","todo"]].map(([R,V,te,G])=>n.jsxs("div",{className:"row",children:[n.jsxs("span",{className:"grow",children:[V,n.jsx(De,{s:G}),n.jsx("div",{className:"faint",children:te})]}),n.jsx(Pe,{on:p[R],onChange:ne=>y({...p,[R]:ne}),label:V})]},R))})]}),n.jsxs("div",{style:{flex:1,minWidth:0,display:"flex",flexDirection:"column",background:"var(--bg-soft)"},children:[n.jsxs("div",{className:"row",style:{padding:"14px 20px",borderBottom:"1px solid var(--border)",background:"var(--surface)"},children:[n.jsx("strong",{children:"分块预览"}),n.jsx(le,{tone:"blue",children:M.name}),n.jsx("span",{className:"faint",children:s.name}),n.jsx("span",{className:"grow"}),n.jsxs("span",{className:"faint",children:["共 ",n.jsx("strong",{style:{color:"var(--text-1)"},children:j.length})," 块 · 平均 ",E," 字 · 最长 ",C," 字"]}),n.jsx(De,{s:"todo",note:"chunk-preview 接口"})]}),b>0&&i.method!=="qa"?n.jsxs("div",{className:"row",style:{padding:"8px 20px",background:"var(--orange-50)",fontSize:13,color:"#b54708"},children:[n.jsx(Bs,{size:14}),"有 ",b," 个分块少于 40 字，语义信息可能不足，建议合并或调大块大小。"]}):null,n.jsx("div",{style:{flex:1,overflow:"auto",padding:20,opacity:I?.55:1,transition:"opacity .2s"},children:n.jsx("div",{className:"col",style:{gap:10},children:j.map((R,V)=>{var te;return n.jsxs("div",{className:"chunk-card",children:[n.jsxs("header",{children:[n.jsxs("span",{className:"idx",children:["#",V+1]}),R.title?n.jsx("span",{className:"ellipsis grow",children:R.title}):n.jsx("span",{className:"grow"}),n.jsxs("span",{children:[R.content.length+(((te=R.q)==null?void 0:te.length)??0)," 字 · ≈",tE(R.content)," tokens"]})]}),R.q?n.jsxs(n.Fragment,{children:[n.jsxs("div",{className:"qa-q",children:["Q：",R.q]}),n.jsxs("div",{className:"qa-a",children:["A：",R.content]})]}):n.jsx("div",{className:"body",children:R.content.replace(/\n{2,}/g,`
`)}),R.children?n.jsxs("div",{style:{marginTop:8},children:[n.jsx("div",{className:"faint",children:"子块（用于检索，命中后返回上方完整父块）"}),R.children.map((G,ne)=>n.jsxs("div",{className:"child body",style:{fontSize:12},children:[n.jsxs("span",{className:"idx",style:{marginRight:6},children:[V+1,".",ne+1]}),G]},ne))]}):null]},V)})})})]})]})}const lE=["解析","切块","索引增强","向量化"];function oE({files:e,configs:s,enhance:i,running:a,onDone:o}){const[c,d]=k.useState(0);k.useEffect(()=>{if(!a)return;const g=window.setInterval(()=>d(m=>m+1),450);return()=>window.clearInterval(g)},[a]);const f=g=>Math.min(100,Math.max(0,(c-g*2)*9)),p=a&&e.every((g,m)=>f(m)>=100),y=Object.entries(i).filter(([,g])=>g).map(([g])=>({question:"问题索引",summary:"摘要索引",meta:"元数据",ocr:"图片理解",cleanHeader:"去页眉页脚"})[g]);return n.jsxs("div",{className:"page",style:{maxWidth:980,margin:"0 auto",width:"100%"},children:[n.jsx("div",{className:"card",children:n.jsxs("table",{className:"table",children:[n.jsx("thead",{children:n.jsxs("tr",{children:[n.jsx("th",{children:"文件"}),n.jsx("th",{children:"切块方式"}),n.jsx("th",{children:"预计分块"}),n.jsx("th",{children:"处理增强"}),n.jsx("th",{style:{width:220},children:a?"进度":"预计耗时"})]})}),n.jsx("tbody",{children:e.map((g,m)=>{const x=s[g.id],j=k1(x.method,g.kind==="table"?Nx:kx,x.params).length,w=f(m),E=lE[Math.min(3,Math.floor(w/25))];return n.jsxs("tr",{children:[n.jsx("td",{children:n.jsxs("div",{className:"row",children:[g.kind==="table"?n.jsx($a,{size:16,color:"#12b76a"}):n.jsx(Wn,{size:16,color:"#3370ff"}),g.name]})}),n.jsx("td",{children:n.jsx(le,{tone:"blue",children:Vs[x.method]})}),n.jsx("td",{children:j}),n.jsx("td",{children:n.jsx("div",{className:"row wrap",style:{gap:4},children:y.map(C=>n.jsx(le,{children:C},C))})}),n.jsx("td",{children:a?w>=100?n.jsxs(le,{tone:"green",children:[n.jsx(fn,{size:12}),"完成"]}):n.jsxs("div",{children:[n.jsxs("div",{className:"row faint",style:{marginBottom:4},children:[w>0?n.jsx(jr,{size:12,className:"spin"}):null,w>0?`${E} · ${w}%`:"排队中"]}),n.jsx("div",{className:"progress",children:n.jsx("i",{style:{width:`${w}%`}})})]}):n.jsx("span",{className:"faint",children:x.method==="qa"||x.method==="semantic"?"约 3 分钟":"约 20 秒"})})]},g.id)})})]})}),a?null:n.jsxs("div",{className:"card pad",style:{marginTop:16},children:[n.jsxs("div",{className:"row",children:[n.jsx(sx,{size:16,color:"var(--primary)"}),n.jsx("strong",{children:"导入后的效果"})]}),n.jsxs("ul",{className:"muted",style:{margin:"8px 0 0",paddingLeft:20,lineHeight:1.9},children:[n.jsx("li",{children:"新分块构建完成后才参与检索，引用本库的 2 个应用无需重新发布。"}),n.jsx("li",{children:"预计调用文本理解模型约 21k tokens（问答对拆分 + 问题索引）。"}),n.jsx("li",{children:"导入完成后可在「检索测试」中用真实问题验证。"})]})]}),p?n.jsx("div",{className:"row",style:{justifyContent:"center",marginTop:24},children:n.jsx("button",{className:"btn primary",onClick:o,children:"返回数据集"})}):null]})}const N0=[{d:"10-21",v:4820},{d:"10-22",v:5310},{d:"10-23",v:5980},{d:"10-24",v:6240},{d:"10-25",v:3120},{d:"10-26",v:2870},{d:"10-27",v:6930}];function aE(){const e=Zt(),s=Je(),i=Math.max(1,...N0.map(o=>o.v)),a=an.filter(o=>o.status!=="draft").sort((o,c)=>c.stats.runs7d-o.stats.runs7d);return n.jsxs("div",{className:"page",children:[n.jsxs("div",{className:"page-head",children:[n.jsxs("div",{className:"grow",children:[n.jsx("h1",{children:"运营看板"}),n.jsx("p",{children:"看清 AI 应用在业务中的使用效果，并把未解决的问题沉淀回知识库。"})]}),n.jsxs("div",{className:"row",style:{alignItems:"center",flex:"none"},children:[(window.__hubUser&&window.__hubUser.role==="admin")?n.jsx("button",{className:"btn",onClick:()=>window.__hubQueries&&window.__hubQueries(),children:"提问记录"}):null,n.jsxs("select",{className:"select",style:{width:140},value:window.__hubRangeLabel||"最近 7 天",onChange:o=>window.__hubSetRange&&window.__hubSetRange(o.target.value),children:[n.jsx("option",{value:"最近 7 天",children:"最近 7 天"}),n.jsx("option",{value:"最近 30 天",children:"最近 30 天"})]})]})]}),n.jsx("div",{className:"grid",style:{gridTemplateColumns:"repeat(5, 1fr)"},children:((window.__hubCardsFn&&window.__hubCardsFn())||[{icon:n.jsx(Xj,{size:15}),label:"调用次数",value:"35,270",delta:"+18.2%"},{icon:n.jsx(xx,{size:15}),label:"活跃用户",value:"3,107",delta:"+9.4%"},{icon:n.jsx(ef,{size:15}),label:"满意度",value:"90.6%",delta:"+1.2pt"},{icon:n.jsx(bj,{size:15}),label:"知识命中率",value:"88.9%",delta:"-0.8pt",down:!0},{icon:n.jsx(vl,{size:15}),label:"转人工率",value:"6.3%",delta:"-2.1pt"}]).map(o=>n.jsxs("div",{className:"card stat",children:[n.jsxs("div",{className:"label",children:[o.icon,o.label]}),n.jsx("div",{className:"value",children:o.value}),n.jsxs("div",{className:`delta ${o.down?"down":""}`,children:[(window.__hubCompare||"较上周 "),o.delta]})]},o.label))}),n.jsxs("div",{className:"row",style:{alignItems:"stretch",gap:16,marginTop:16},children:[n.jsxs("div",{className:"card pad grow",children:[n.jsxs("div",{className:"row",style:{marginBottom:20},children:[n.jsx("strong",{className:"grow",children:"每日调用"}),n.jsx("span",{className:"faint",children:"全部应用"})]}),n.jsx("div",{className:"bar-chart",style:{height:160,marginBottom:24},children:N0.map(o=>n.jsx("div",{style:{height:`${o.v/i*100}%`},title:`${o.d}：${o.v.toLocaleString()} 次`,children:n.jsx("span",{children:o.d})},o.d))})]}),n.jsxs("div",{className:"card pad",style:{width:420},children:[n.jsx("strong",{children:"应用排行"}),a.slice(0,5).map((o,c)=>n.jsxs("div",{className:"list-row",style:{cursor:"pointer"},onClick:()=>e(`/apps/${o.id}?tab=logs`),children:[n.jsx("span",{className:"faint",style:{width:14},children:c+1}),n.jsx(On,{icon:o.icon,color:o.color,size:"sm"}),n.jsx("span",{className:"grow ellipsis",children:o.name}),n.jsx("span",{style:{fontVariantNumeric:"tabular-nums"},children:o.stats.runs7d.toLocaleString()}),n.jsxs(le,{tone:o.stats.satisfaction>=88?"green":"orange",children:o.stats.satisfaction==null?"—":[o.stats.satisfaction,"%"]})]},o.id))]})]}),n.jsxs("div",{className:"row",style:{alignItems:"stretch",gap:16,marginTop:16},children:[n.jsxs("div",{className:"card pad grow",children:[n.jsxs("div",{className:"row",children:[n.jsxs("strong",{className:"grow",children:["知识缺口",n.jsx(De,{s:"todo",note:"未命中问题聚类"})]}),n.jsx("span",{className:"faint",children:"检索无结果或被点踩的问题，按相似问题聚合"})]}),n.jsxs("table",{className:"table",style:{marginTop:10},children:[n.jsx("thead",{children:n.jsxs("tr",{children:[n.jsx("th",{children:"问题"}),n.jsx("th",{children:"次数"}),n.jsx("th",{children:"来源应用"}),n.jsx("th",{children:"建议补充到"}),n.jsx("th",{})]})}),n.jsx("tbody",{children:tw.map(o=>n.jsxs("tr",{children:[n.jsx("td",{children:o.q}),n.jsx("td",{children:n.jsx(le,{tone:"red",children:o.count})}),n.jsx("td",{className:"muted",children:o.app}),n.jsx("td",{children:n.jsx(le,{tone:"blue",children:o.kb})}),n.jsx("td",{children:n.jsxs("button",{className:"btn sm",onClick:()=>{s("已带入问题，请补充答案"),e("/knowledge/kb-product/import")},children:["补充知识",n.jsx(la,{size:13})]})})]},o.q))})]})]}),n.jsxs("div",{className:"card pad",style:{width:420},children:[n.jsxs("div",{className:"row",children:[n.jsx("strong",{className:"grow",children:"最新差评与转人工"}),(window.__hubUser&&window.__hubUser.handoffStaff)?n.jsx("button",{className:"btn sm",onClick:()=>window.__hubHandoff&&window.__hubHandoff(),children:"去处理"}):null]}),(window.__hubIssues||wd).filter(o=>o.feedback==="bad"||o.status!=="ok").map(o=>n.jsxs("div",{className:"list-row",style:{alignItems:"flex-start"},children:[n.jsx(On,{icon:Wr(o.app).icon,color:Wr(o.app).color,size:"sm"}),n.jsxs("div",{className:"grow",children:[n.jsx("div",{style:{fontSize:13},children:o.question}),n.jsxs("div",{className:"faint",children:[Wr(o.app).name," · ",o.time]})]}),o.status==="handoff"?n.jsx(le,{tone:"orange",children:"转人工"}):o.status==="nohit"?n.jsx(le,{tone:"red",children:"未命中"}):n.jsx(le,{tone:"red",children:"点踩"})]},o.id))]})]})]})}const S0={general:n.jsx(Q2,{size:20}),qa:n.jsx(ox,{size:20}),table:n.jsx($a,{size:20}),web:n.jsx(ti,{size:20}),feishu:n.jsx(K2,{size:20})},cE={general:"ready",qa:"todo",table:"partial",web:"todo",feishu:"todo"};function N1({health:e}){return e==="ok"||e==="healthy"?n.jsxs(le,{tone:"green",children:[n.jsx(fn,{size:12}),"可用"]}):e==="building"?n.jsxs(le,{tone:"blue",children:[n.jsx(jr,{size:12,className:"spin"}),"索引中"]}):e==="empty"||e==="pending"?n.jsx(le,{tone:"orange",children:"待构建"}):n.jsxs(le,{tone:"orange",children:[n.jsx(Bs,{size:12}),"有文件失败"]})}function uE(){const e=Zt(),s=Je(),[i,a]=k.useState(""),[o,c]=k.useState(!1),[d,f]=k.useState("general"),[p,y]=k.useState(""),g=Oa.filter(m=>!i||`${m.name}${m.desc}`.includes(i));return n.jsxs("div",{className:"page",children:[n.jsxs("div",{className:"page-head",children:[n.jsxs("div",{className:"grow",children:[n.jsx("h1",{children:"知识库"}),n.jsx("p",{children:"管理企业知识资产。每个导入的文件可以使用不同的切块方式，构建前先预览效果。"})]}),n.jsxs("div",{className:"search-box",style:{width:260},children:[n.jsx(qn,{size:15}),n.jsx("input",{className:"input",placeholder:"搜索知识库",value:i,onChange:m=>a(m.target.value)})]}),n.jsxs("button",{className:"btn primary",onClick:()=>c(!0),children:[n.jsx(ot,{size:16}),"新建知识库"]})]}),n.jsx("div",{className:"grid auto",children:g.map(m=>n.jsxs("article",{className:"card pad hover",onClick:()=>e(`/knowledge/${m.id}`),children:[n.jsxs("div",{className:"row",style:{alignItems:"flex-start"},children:[n.jsx("span",{className:"avatar-tile lg",style:{background:m.color},children:S0[m.type]}),n.jsxs("div",{className:"grow",children:[n.jsx("strong",{style:{fontSize:15},children:m.name}),n.jsxs("div",{className:"row",style:{marginTop:4},children:[n.jsx(le,{children:Ki[m.type].name}),n.jsx(N1,{health:m.health})]})]})]}),n.jsx("p",{className:"muted clamp-2",style:{fontSize:13,marginTop:10,minHeight:42},children:m.desc}),n.jsxs("div",{className:"row",style:{marginTop:12,gap:16,fontSize:13},children:[n.jsxs("span",{children:[n.jsx("strong",{children:m.collections})," ",n.jsx("span",{className:"faint",children:"个文件"})]}),n.jsxs("span",{children:[n.jsx("strong",{children:m.chunks.toLocaleString()})," ",n.jsx("span",{className:"faint",children:"个分块"})]}),n.jsx("span",{className:"grow"}),n.jsx("span",{className:"faint",children:m.embedding})]}),n.jsx("div",{className:"divider",style:{margin:"12px 0"}}),n.jsxs("div",{className:"row faint",children:[n.jsxs("span",{children:["被 ",m.usedBy.length," 个应用引用："]}),n.jsx("span",{className:"ellipsis grow",children:m.usedBy.map(x=>{var j;return(j=Wr(x))==null?void 0:j.name}).join("、")})]})]},m.id))}),n.jsxs(Un,{open:o,title:"新建知识库",onClose:()=>c(!1),footer:n.jsxs(n.Fragment,{children:[n.jsx("button",{className:"btn",onClick:()=>c(!1),children:"取消"}),n.jsx("button",{className:"btn primary",disabled:!p.trim(),onClick:()=>window.__hubCreateKb&&window.__hubCreateKb(d,p,()=>c(!1),s,e),children:"创建并导入数据"})]}),children:[n.jsx(ae,{label:"知识库类型",required:!0,children:n.jsx("div",{className:"grid c3",style:{gap:10},children:["general","qa","table","web","feishu"].map(m=>n.jsxs("button",{type:"button",className:`method-card ${d===m?"active":""}`,onClick:()=>f(m),children:[n.jsx("span",{style:{color:"var(--primary)"},children:S0[m]}),n.jsxs("div",{children:[n.jsxs("h4",{children:[Ki[m].name,n.jsx(De,{s:cE[m]})]}),n.jsx("p",{children:Ki[m].desc})]})]},m))})}),n.jsx(ae,{label:"名称",required:!0,children:n.jsx("input",{className:"input",value:p,onChange:m=>y(m.target.value),placeholder:"例如：华东区域销售政策",autoFocus:!0})}),n.jsx(ae,{label:"简介",hint:"应用的 AI 会据此判断何时检索本库",children:n.jsx("textarea",{className:"textarea",style:{minHeight:64},placeholder:"说明知识库包含哪些内容、适合回答什么问题"})}),d==="web"?n.jsx(ae,{label:"站点地址",required:!0,children:n.jsx("input",{className:"input",placeholder:"https://help.example.com/docs"})}):null,d==="feishu"?n.jsx(ae,{label:"飞书知识空间",required:!0,children:n.jsxs("select",{className:"select",children:[n.jsx("option",{children:"产品中心 / 帮助文档"}),n.jsx("option",{children:"人力行政 / 制度汇编"})]})}):null,n.jsxs("div",{className:"form-grid",children:[n.jsx(ae,{label:"索引模型",required:!0,hint:"创建后不可更改",children:n.jsx("select",{className:"select",children:Kr.filter(m=>m.type==="Embedding").map(m=>n.jsxs("option",{children:[m.name," · ",m.provider]},m.name))})}),n.jsx(ae,{label:"文本理解模型",hint:"用于问答拆分、语义分块、索引增强",children:n.jsx("select",{className:"select",children:Kr.filter(m=>m.type==="LLM").map(m=>n.jsx("option",{children:m.name},m.name))})})]}),n.jsx(ae,{label:"图片理解模型",hint:"扫描件、图片、图表的 OCR 与描述",children:n.jsxs("select",{className:"select",children:[n.jsx("option",{children:"Qwen-VL-Max · 通义千问"}),n.jsx("option",{children:"不处理图片"})]})})]})]})}const S1={file:n.jsx(Wn,{size:17,color:"#3370ff"}),web:n.jsx(ti,{size:17,color:"#12b76a"}),text:n.jsx(mx,{size:17,color:"#7a5af8"}),qa_csv:n.jsx(hx,{size:17,color:"#0e9384"}),feishu:n.jsx(Kd,{size:17,color:"#3370ff"})};function dE(){const{kbId:e=""}=xl(),s=Ws(e)??Ws("kb-product"),i=`/knowledge/${s.id}`;return n.jsxs("div",{className:"sub-layout",children:[n.jsxs("aside",{className:"sub-side",children:[n.jsxs(Qr,{className:"back",to:"/knowledge",children:[n.jsx(La,{size:14}),"全部知识库"]}),n.jsxs("div",{className:"row",style:{padding:"0 6px 14px",alignItems:"flex-start"},children:[n.jsx("span",{className:"avatar-tile",style:{background:s.color},children:n.jsx(Kt,{name:"Database",size:18})}),n.jsxs("div",{className:"grow",children:[n.jsx("strong",{className:"ellipsis",style:{display:"block"},children:s.name}),n.jsx("span",{className:"faint",children:Ki[s.type].name})]})]}),n.jsxs(As,{end:!0,to:i,className:({isActive:a})=>`sub-link ${a?"active":""}`,children:[n.jsx(Wn,{size:16}),"数据集"]}),n.jsxs(As,{to:`${i}/search`,className:({isActive:a})=>`sub-link ${a?"active":""}`,children:[n.jsx(mj,{size:16}),"检索测试"]}),n.jsxs(As,{to:`${i}/settings`,className:({isActive:a})=>`sub-link ${a?"active":""}`,children:[n.jsx(Fa,{size:16}),"配置"]}),n.jsx("div",{className:"divider"}),n.jsxs("dl",{className:"kv",style:{padding:"0 6px",gridTemplateColumns:"64px 1fr"},children:[n.jsx("dt",{children:"文件"}),n.jsx("dd",{children:s.collections}),n.jsx("dt",{children:"分块"}),n.jsx("dd",{children:s.chunks.toLocaleString()}),n.jsx("dt",{children:"索引模型"}),n.jsx("dd",{children:s.embedding}),n.jsx("dt",{children:"状态"}),n.jsx("dd",{children:n.jsx(N1,{health:s.health})})]}),n.jsx("div",{className:"divider"}),n.jsx("div",{className:"faint",style:{padding:"0 6px 6px"},children:"引用本库的应用"}),s.usedBy.map(a=>{const o=Wr(a);return n.jsxs(Qr,{to:`/apps/${a}`,className:"sub-link",style:{fontSize:13},children:[n.jsx(Kt,{name:o.icon,size:15}),o.name]},a)})]}),n.jsx("section",{className:"sub-main",children:n.jsxs(q0,{children:[n.jsx(xt,{index:!0,element:n.jsx(hE,{kbId:s.id})}),n.jsx(xt,{path:"collection/:cid",element:n.jsx(pE,{kbId:s.id})}),n.jsx(xt,{path:"search",element:n.jsx(gE,{})}),n.jsx(xt,{path:"settings",element:n.jsx(yE,{kbId:s.id})})]})})]})}function fE({c:e}){return e.status==="ready"?n.jsx(le,{tone:"green",children:"已就绪"}):e.status==="queued"?n.jsx(le,{children:"排队中"}):e.status==="indexing"?n.jsxs("div",{style:{width:120},children:[n.jsxs("div",{className:"row faint",style:{marginBottom:4},children:[n.jsx(jr,{size:12,className:"spin"}),"索引中 ",e.progress,"%"]}),n.jsx("div",{className:"progress",children:n.jsx("i",{style:{width:`${e.progress}%`}})})]}):n.jsxs("div",{children:[n.jsxs(le,{tone:"red",children:[n.jsx(tj,{size:12}),"失败"]}),n.jsx("div",{className:"faint",style:{marginTop:4,maxWidth:200},children:e.error})]})}function hE({kbId:e}){const s=Zt(),i=Je(),[a,o]=k.useState(""),[c,d]=k.useState("all"),[f,p]=k.useState(null),[y,g]=k.useState("auto"),m=Jj[e],j=((window.__hubDocs&&window.__hubDocs[e])||(m?ga.slice(0,m.length).map((w,E)=>({...w,name:m[E],source:m[E].includes(".example.com")?"web":w.source,tags:[]})):ga)).filter(w=>(c==="all"||w.status===c)&&(!a||w.name.includes(a)));return n.jsxs("div",{className:"page",children:[n.jsxs("div",{className:"page-head",children:[n.jsxs("div",{className:"grow",children:[n.jsx("h1",{children:"数据集"}),n.jsx("p",{children:"每个文件独立设置切块方式，可随时重新切块，不影响其他文件。"})]}),n.jsxs("button",{className:"btn",onClick:()=>i("已开始同步：检测到 3 个文件有更新"),children:[n.jsx(cx,{size:15}),"同步更新"]}),n.jsxs("button",{className:"btn primary",onClick:()=>s(`/knowledge/${e}/import`),children:[n.jsx(qj,{size:15}),"导入数据"]})]}),n.jsxs("div",{className:"row",style:{marginBottom:12},children:[n.jsx("div",{className:"seg",children:[["all","全部"],["ready","已就绪"],["indexing","索引中"],["failed","失败"]].map(([w,E])=>n.jsxs("button",{className:c===w?"active":"",onClick:()=>d(w),children:[E,w==="failed"?n.jsx(le,{tone:"red",children:"1"}):null]},w))}),n.jsx("span",{className:"grow"}),n.jsxs("div",{className:"search-box",style:{width:240},children:[n.jsx(qn,{size:15}),n.jsx("input",{className:"input sm",placeholder:"搜索文件名",value:a,onChange:w=>o(w.target.value)})]})]}),n.jsxs("table",{className:"table",children:[n.jsx("thead",{children:n.jsxs("tr",{children:[n.jsx("th",{children:"名称"}),n.jsxs("th",{children:["切块方式 ",n.jsx(De,{s:"partial",note:"需按文件存储"})]}),n.jsx("th",{children:"分块数"}),n.jsx("th",{children:"状态"}),n.jsx("th",{children:"更新时间"}),n.jsx("th",{style:{width:120},children:"操作"})]})}),n.jsx("tbody",{children:j.map(w=>n.jsxs("tr",{className:"clickable",onClick:()=>w.status==="ready"&&s(`/knowledge/${e}/collection/${w.id}`),children:[n.jsx("td",{children:n.jsxs("div",{className:"row",children:[S1[w.source],n.jsxs("div",{children:[n.jsx("div",{style:{fontWeight:500},children:w.name}),n.jsxs("div",{className:"row faint",style:{gap:6},children:[n.jsx("span",{children:w.size}),w.tags.map(E=>n.jsx(le,{children:E},E))]})]})]})}),n.jsx("td",{children:n.jsx(le,{tone:"blue",children:Vs[w.method]})}),n.jsx("td",{children:w.chunks||"—"}),n.jsx("td",{children:n.jsx(fE,{c:w})}),n.jsx("td",{className:"faint",children:w.updatedAt}),n.jsx("td",{onClick:E=>E.stopPropagation(),children:n.jsxs("div",{className:"row",style:{gap:2},children:[w.status==="failed"?n.jsx("button",{className:"btn sm",onClick:()=>i("已使用 Qwen-VL-Max 重新解析"),children:"OCR 重试"}):n.jsx("button",{className:"btn sm ghost",onClick:()=>{p(w),g(w.method)},children:"重新切块"}),n.jsx("button",{className:"btn ghost sm icon","aria-label":"更多",children:n.jsx(tx,{size:15})})]})})]},w.id))})]}),n.jsxs(Un,{open:!!f,title:`重新切块：${(f==null?void 0:f.name)??""}`,onClose:()=>p(null),wide:!0,footer:n.jsxs(n.Fragment,{children:[n.jsx("button",{className:"btn",onClick:()=>p(null),children:"取消"}),n.jsx("button",{className:"btn",onClick:()=>s(`/knowledge/${e}/import?file=${f==null?void 0:f.id}`),children:"调整参数并预览"}),n.jsx("button",{className:"btn primary",onClick:()=>{p(null),i(`已按「${Vs[y]}」重新切块，完成后自动替换旧索引`)},children:"确认重新切块"})]}),children:[n.jsx("p",{className:"muted",style:{marginBottom:12},children:"新索引构建完成前，旧分块继续提供检索，应用不会中断。"}),n.jsx("div",{className:"grid c3",style:{gap:10},children:rl.map(w=>n.jsxs("button",{className:`method-card ${y===w.key?"active":""}`,onClick:()=>g(w.key),children:[n.jsx("span",{style:{color:"var(--primary)"},children:n.jsx(Kt,{name:w.icon})}),n.jsxs("div",{children:[n.jsxs("h4",{children:[w.name,w.needsLlm?n.jsx(le,{tone:"purple",children:"LLM"}):null]}),n.jsx("p",{children:w.bestFor})]})]},w.key))})]})]})}const xd={default:{name:"默认",tone:""},question:{name:"问题",tone:"blue"},summary:{name:"摘要",tone:"purple"},custom:{name:"自定义",tone:"teal"}};function pE({kbId:e}){const{cid:s}=xl(),i=Je(),a=(window.__hubDocById&&window.__hubDocById[s])||ga.find(m=>m.id===s)||ga[0],[o,c]=k.useState(""),[d,f]=k.useState(null),[p,y]=k.useState(""),g=(window.__hubDocById&&window.__hubDocById[s]?[]:Sx).filter(m=>!o||m.content.includes(o)||m.title.includes(o));return n.jsxs("div",{className:"page",children:[n.jsxs("div",{className:"row faint",style:{marginBottom:8},children:[n.jsx(Qr,{to:`/knowledge/${e}`,children:"数据集"}),n.jsx(Gd,{size:13}),n.jsx("span",{children:a.name})]}),n.jsxs("div",{className:"page-head",children:[n.jsxs("div",{className:"grow",children:[n.jsxs("h1",{className:"row",children:[S1[a.source],a.name]}),n.jsxs("div",{className:"row",style:{marginTop:8},children:[n.jsx(le,{tone:"blue",children:Vs[a.method]}),n.jsx(le,{children:"标题层级 H1–H3"}),n.jsx(le,{children:"超长继续切分 · 500 字"}),n.jsx(le,{tone:"purple",children:"问题索引增强"}),n.jsxs("span",{className:"faint",children:["共 ",a.chunks," 块 · ",a.size]})]})]}),n.jsxs("button",{className:"btn",onClick:()=>i("已打开原文预览"),children:[n.jsx(Wn,{size:15}),"查看原文"]}),n.jsxs("button",{className:"btn",children:[n.jsx(ot,{size:15}),"新增分块"]})]}),n.jsxs("div",{className:"row",style:{marginBottom:14},children:[n.jsxs("div",{className:"search-box grow",style:{maxWidth:360},children:[n.jsx(qn,{size:15}),n.jsx("input",{className:"input sm",placeholder:"搜索分块内容",value:o,onChange:m=>c(m.target.value)})]}),n.jsx("span",{className:"grow"}),n.jsx("span",{className:"faint",children:"按被引用次数排序可发现高频知识"})]}),n.jsx("div",{className:"grid c2",style:{gap:12},children:g.map(m=>n.jsxs("div",{className:"chunk-card",style:{cursor:"pointer"},onClick:()=>f(m),children:[n.jsxs("header",{children:[n.jsxs("span",{className:"idx",children:["#",m.index]}),n.jsx("span",{className:"ellipsis grow",children:m.title}),n.jsxs("span",{children:[m.tokens," tokens"]})]}),n.jsx("div",{className:"body clamp-3",children:m.content}),n.jsxs("div",{className:"row",style:{marginTop:10,fontSize:12},children:[n.jsxs("span",{className:"faint",children:[n.jsx(yj,{size:12,style:{verticalAlign:-2}})," ",m.indexes.length," 个索引"]}),m.indexes.filter(x=>x.type!=="default").slice(0,2).map(x=>n.jsx(le,{tone:xd[x.type].tone,children:x.text},x.text)),n.jsx("span",{className:"grow"}),n.jsxs("span",{className:"faint",children:["被引用 ",m.hits," 次"]})]})]},m.id))}),n.jsx(tf,{open:!!d,title:`编辑分块 #${(d==null?void 0:d.index)??""}`,onClose:()=>f(null),footer:n.jsxs(n.Fragment,{children:[n.jsxs("button",{className:"btn danger",children:[n.jsx(xa,{size:14}),"删除"]}),n.jsx("span",{className:"grow"}),n.jsx("button",{className:"btn",onClick:()=>f(null),children:"取消"}),n.jsx("button",{className:"btn primary",onClick:()=>{f(null),i("分块已保存，向量已更新")},children:"保存"})]}),children:d?n.jsxs(n.Fragment,{children:[n.jsx(ae,{label:"标题路径",children:n.jsx("input",{className:"input",defaultValue:d.title})}),n.jsx(ae,{label:"分块内容",hint:`${d.content.length} 字`,children:n.jsx("textarea",{className:"textarea",style:{minHeight:180},defaultValue:d.content})}),n.jsx(ae,{label:n.jsxs(n.Fragment,{children:["检索索引",n.jsx(De,{s:"todo",note:"一块多向量"})]}),hint:"每条索引单独向量化，命中任一条即召回本块",children:n.jsxs("div",{className:"col",children:[d.indexes.map(m=>n.jsxs("div",{className:"row",style:{border:"1px solid var(--border)",borderRadius:8,padding:"6px 10px"},children:[n.jsx(le,{tone:xd[m.type].tone,children:xd[m.type].name}),n.jsx("span",{className:"grow",children:m.text}),m.type!=="default"?n.jsx("button",{className:"btn ghost sm icon","aria-label":"删除索引",children:n.jsx(xa,{size:14})}):null]},m.text)),n.jsxs("div",{className:"row",children:[n.jsx("input",{className:"input",placeholder:"添加一个用户可能的问法，例如「开不了机」",value:p,onChange:m=>y(m.target.value)}),n.jsx("button",{className:"btn",onClick:()=>{y(""),i("已添加自定义索引")},children:"添加"})]}),n.jsxs("button",{className:"btn ghost",style:{alignSelf:"flex-start",color:"var(--purple)"},onClick:()=>i("AI 已生成 3 个问题索引"),children:[n.jsx(Ha,{size:15}),"AI 生成问题索引"]})]})})]}):null})]})}const mE={semantic:[{chunk:"k3",scores:{语义:.71}},{chunk:"k4",scores:{语义:.68}},{chunk:"k2",scores:{语义:.52}}],fulltext:[{chunk:"k4",scores:{全文:14.2}}],hybrid:[{chunk:"k4",scores:{语义:.68,全文:14.2,RRF:.032,Rerank:.94}},{chunk:"k3",scores:{语义:.71,RRF:.016,Rerank:.41}}]};function xE(e,s){const i=new RegExp(`(${s.map(a=>a.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|")})`,"g");return e.split(i).map((a,o)=>s.includes(a)?n.jsx("mark",{style:{background:"#fef0c7",padding:"0 2px",borderRadius:3},children:a},o):a)}function gE(){const[e,s]=k.useState("储能柜报 E07 是什么问题？"),[i,a]=k.useState("hybrid"),[o,c]=k.useState(!0),[d,f]=k.useState(!0),[p,y]=k.useState(3e3),[g,m]=k.useState(.4),[x,j]=k.useState("hybrid"),[w,E]=k.useState(!1),C=(window.__hubHits!=null?window.__hubHits:mE[x]),b=()=>{E(!0);const done=()=>{j(i),E(!1)};const kbId=(location.hash.split("/")[2]||"");window.__hubRetrieve?window.__hubRetrieve(kbId,e,{mode:i,rerank:o,topK:p,score:g},done):done()};return n.jsxs("div",{className:"page",style:{display:"flex",gap:24,alignItems:"flex-start"},children:[n.jsxs("div",{style:{width:380,flex:"none"},children:[n.jsx("h1",{style:{fontSize:20,fontWeight:600},children:"检索测试"}),n.jsx("p",{className:"muted",style:{margin:"4px 0 16px"},children:"用真实问题验证召回效果，参数可直接同步到应用的知识库节点。"}),n.jsxs("div",{className:"card pad",children:[n.jsx("textarea",{className:"textarea",value:e,onChange:M=>s(M.target.value)}),n.jsxs(ae,{label:n.jsxs(n.Fragment,{children:["检索模式",n.jsx(De,{s:"partial",note:"仅语义"})]}),children:[n.jsx("div",{className:"seg",style:{width:"100%"},children:[["semantic","语义检索"],["fulltext","全文检索"],["hybrid","混合检索"]].map(([M,S])=>n.jsx("button",{style:{flex:1},className:i===M?"active":"",onClick:()=>a(M),children:S},M))}),n.jsx("p",{className:"faint",style:{marginTop:6},children:i==="semantic"?"按语义相似度召回，擅长同义表达。":i==="fulltext"?"按关键词匹配，擅长编号、型号、条款号。":"语义 + 全文并行召回，RRF 融合排序，推荐。"})]}),n.jsxs("div",{className:"row form-item",children:[n.jsxs("span",{className:"grow",children:["结果重排（Rerank）",n.jsx(De,{s:"ready"})]}),n.jsx(Pe,{on:o,onChange:c,label:"结果重排"})]}),n.jsxs("div",{className:"row form-item",children:[n.jsxs("span",{className:"grow",children:["问题优化（结合上下文补全指代）",n.jsx(De,{s:"todo"})]}),n.jsx(Pe,{on:d,onChange:f,label:"问题优化"})]}),n.jsx(ae,{label:"引用上限",hint:"tokens",children:n.jsx(rt,{value:p,min:500,max:12e3,step:500,onChange:y})}),n.jsx(ae,{label:"最低相关度",children:n.jsx(rt,{value:g,min:0,max:1,step:.05,onChange:m})}),n.jsxs("button",{className:"btn primary",style:{width:"100%"},onClick:b,disabled:w,children:[w?n.jsx(jr,{size:15,className:"spin"}):n.jsx(qn,{size:15}),"测试"]})]}),n.jsx("div",{className:"section-title",style:{fontSize:13},children:"测试历史"}),(window.__hubRetrieveHistory||[]).map(M=>n.jsxs("button",{className:"sub-link",onClick:()=>s(M),children:[n.jsx(qn,{size:13,className:"muted"}),M]},M))]}),n.jsxs("div",{className:"grow",children:[n.jsxs("div",{className:"row",style:{marginBottom:12,marginTop:4},children:[n.jsx("strong",{children:"召回结果"}),n.jsx(le,{children:x==="semantic"?"语义检索":x==="fulltext"?"全文检索":"混合检索"}),n.jsxs("span",{className:"faint",children:[C.length," 条 · 耗时 ",window.__hubRetrieveMs!=null?window.__hubRetrieveMs:(x==="hybrid"?286:142)," ms"]}),n.jsx("span",{className:"grow"}),d?n.jsx("span",{className:"faint",children:"优化后问题：「ES-200 储能柜 E07 故障代码含义与处理方法」"}):null]}),!window.__hubLive&&x==="semantic"?n.jsx("div",{className:"card pad",style:{background:"var(--orange-50)",borderColor:"#fef0c7",marginBottom:12,fontSize:13},children:"纯语义检索把「首次开机」排在了「E07 故障代码」前面：编号类问题建议使用混合检索。"}):null,n.jsx("div",{className:"col",style:{gap:12,opacity:w?.4:1},children:C.map((M,S)=>{const z=Sx.find(A=>A.id===M.chunk)||{title:M.title||"",content:M.content||""};return n.jsxs("div",{className:"chunk-card",children:[n.jsxs("header",{children:[n.jsxs("span",{className:"idx",children:["TOP ",S+1]}),Object.entries(M.scores).map(([A,I])=>n.jsxs(le,{tone:A==="Rerank"?"green":A==="RRF"?"purple":"blue",children:[A," ",n.jsx("span",{className:"score",children:I})]},A)),n.jsx("span",{className:"grow"}),n.jsx("span",{className:"ellipsis",children:M.file||"—"})]}),n.jsx("div",{style:{fontSize:12,color:"var(--text-3)",marginBottom:4},children:z.title}),n.jsx("div",{className:"body",children:xE(z.content,String(e||"").split(/\s+/).filter(Boolean).slice(0,4))})]},M.chunk)})})]})]})}function yE({kbId:e}){const s=Ws(e),i=Je(),[a,o]=k.useState("auto"),[c,d]=k.useState(!0),[f,p]=k.useState(!1),[y,g]=k.useState(!0),[m,x]=k.useState(!0),j=k.useMemo(()=>Kr.filter(w=>w.type==="LLM"),[]);return n.jsxs("div",{className:"page",style:{maxWidth:860},children:[n.jsxs("div",{className:"page-head",children:[n.jsxs("div",{className:"grow",children:[n.jsx("h1",{children:"配置"}),n.jsx("p",{children:"新导入文件的默认设置；已导入文件保留各自的切块方式。"})]}),n.jsx("button",{className:"btn primary",onClick:()=>i("配置已保存"),children:"保存"})]}),n.jsxs("div",{className:"card pad",children:[n.jsx("div",{className:"section-title",style:{marginTop:0},children:"基础信息"}),n.jsxs("div",{className:"form-grid",children:[n.jsx(ae,{label:"名称",children:n.jsx("input",{className:"input",defaultValue:s.name})}),n.jsx(ae,{label:"管理员",children:n.jsx("input",{className:"input",defaultValue:`${s.owner} · 周敏`})})]}),n.jsx(ae,{label:"简介",children:n.jsx("textarea",{className:"textarea",style:{minHeight:60},defaultValue:s.desc})})]}),n.jsxs("div",{className:"card pad",style:{marginTop:16},children:[n.jsx("div",{className:"section-title",style:{marginTop:0},children:"模型"}),n.jsxs("div",{className:"form-grid",children:[n.jsx(ae,{label:"索引模型",hint:"变更需全库重建",children:n.jsx("select",{className:"select",defaultValue:s.embedding,children:n.jsx("option",{children:s.embedding})})}),n.jsx(ae,{label:"文本理解模型",children:n.jsx("select",{className:"select",children:j.map(w=>n.jsx("option",{children:w.name},w.name))})}),n.jsx(ae,{label:"图片理解模型",children:n.jsxs("select",{className:"select",children:[n.jsx("option",{children:"Qwen-VL-Max"}),n.jsx("option",{children:"不处理"})]})}),n.jsx(ae,{label:"重排模型",children:n.jsxs("select",{className:"select",children:[n.jsx("option",{children:"bge-reranker-v2-m3"}),n.jsx("option",{children:"不使用"})]})})]})]}),n.jsxs("div",{className:"card pad",style:{marginTop:16},children:[n.jsx("div",{className:"section-title",style:{marginTop:0},children:"默认处理方式"}),n.jsx(ae,{label:"默认切块方式",hint:"导入时会按文件类型推荐，可逐个修改",children:n.jsx("select",{className:"select",value:a,onChange:w=>o(w.target.value),children:rl.map(w=>n.jsxs("option",{value:w.key,children:[w.name," — ",w.bestFor]},w.key))})}),n.jsxs("div",{className:"col",style:{gap:12},children:[n.jsxs("div",{className:"row",children:[n.jsxs("span",{className:"grow",children:[n.jsx(Os,{size:14,color:"var(--purple)"})," 自动生成问题索引",n.jsx("div",{className:"faint",children:"每块生成 3–5 个用户可能的问法，提升口语化问题的召回"})]}),n.jsx(Pe,{on:c,onChange:d,label:"问题索引"})]}),n.jsxs("div",{className:"row",children:[n.jsxs("span",{className:"grow",children:["自动生成摘要索引",n.jsx("div",{className:"faint",children:"长分块额外增加一条摘要向量"})]}),n.jsx(Pe,{on:f,onChange:p,label:"摘要索引"})]}),n.jsxs("div",{className:"row",children:[n.jsxs("span",{className:"grow",children:["元数据抽取",n.jsx(De,{s:"ready"}),n.jsx("div",{className:"faint",children:"抽取时间、版本、主体、负责人，可在检索时过滤"})]}),n.jsx(Pe,{on:y,onChange:g,label:"元数据抽取"})]}),n.jsxs("div",{className:"row",children:[n.jsxs("span",{className:"grow",children:["图片 OCR 与描述",n.jsx(De,{s:"ready"}),n.jsx("div",{className:"faint",children:"扫描件与图片页自动识别文字，图表生成文字描述"})]}),n.jsx(Pe,{on:m,onChange:x,label:"图片处理"})]})]})]}),n.jsxs("div",{className:"card pad",style:{marginTop:16},children:[n.jsx("div",{className:"section-title",style:{marginTop:0},children:"权限"}),n.jsxs("div",{className:"row wrap",children:[n.jsx(le,{tone:"blue",children:"客服中心（可编辑）"}),n.jsx(le,{children:"市场部（只读）"}),n.jsx(le,{children:"全员（仅通过应用使用）"}),n.jsxs("button",{className:"btn sm",children:[n.jsx(ot,{size:13}),"添加协作者"]})]})]}),n.jsx("div",{className:"card pad",style:{marginTop:16,borderColor:"#fee4e2"},children:n.jsxs("div",{className:"row",children:[n.jsxs("div",{className:"grow",children:[n.jsx("strong",{children:"删除知识库"}),n.jsxs("div",{className:"faint",children:["将同时删除 ",s.collections," 个文件和全部索引，引用它的 ",s.usedBy.length," 个应用会失去该知识来源。"]})]}),n.jsxs("button",{className:"btn danger",children:[n.jsx(xa,{size:14}),"删除"]})]})})]})}const vE=[{name:"周敏",dept:"客服中心",role:"平台管理员",last:"刚刚"},{name:"李想",dept:"战略部",role:"应用开发者",last:"1 小时前"},{name:"王律",dept:"法务部",role:"应用开发者",last:"昨天"},{name:"陈晨",dept:"人力行政部",role:"知识库管理员",last:"10-24"},{name:"黄磊",dept:"研发部",role:"业务使用者",last:"10:15"}],jE=[{name:"平台管理员",desc:"模型、工具、成员与全部资源",dev:"ready"},{name:"应用开发者",desc:"搭建、调试、发布本部门应用",dev:"partial"},{name:"知识库管理员",desc:"管理被授权的知识库与切块",dev:"ready"},{name:"业务使用者",desc:"只在工作台使用已发布应用",dev:"ready"}];function wE(){const e=Je(),[s,i]=k.useState(window.__hubSettingsTab||"members");return n.jsxs("div",{className:"page",style:{maxWidth:1080},children:[n.jsx("div",{className:"page-head",children:n.jsxs("div",{className:"row",children:[n.jsxs("div",{className:"grow",children:[n.jsx("h1",{children:"设置"}),n.jsx("p",{children:"团队、角色与权限、Agent 接入和审计。"})]}),s==="audit"?n.jsx("button",{className:"btn",onClick:()=>window.__hubExportAudit&&window.__hubExportAudit(e),children:"导出表格"}):null]})}),n.jsx("div",{className:"tabs",style:{marginBottom:16},children:[["members","成员"],["roles","角色与权限"],["agent","Agent 接入"],["audit","审计日志"]].map(([a,o])=>n.jsx("button",{className:`tab ${s===a?"active":""}`,onClick:()=>{window.__hubSettingsTab=a,i(a)},children:o},a))}),s==="members"?n.jsxs(n.Fragment,{children:[n.jsxs("div",{className:"row",style:{marginBottom:12},children:[n.jsxs("span",{className:"grow faint",children:["成员来自企业 SSO（飞书 / 企业微信），按部门自动同步",n.jsx(De,{s:"todo",note:"OIDC"})]}),n.jsxs("div",{className:"row",children:[(window.__hubUser&&window.__hubUser.role==="admin")?n.jsx("button",{className:"btn",onClick:()=>window.__hubDepartments&&window.__hubDepartments(),children:"管理部门"}):null,n.jsxs("button",{className:"btn primary",onClick:()=>window.__hubInvite&&window.__hubInvite(e),children:[n.jsx(ot,{size:15}),"邀请成员"]})]})]}),n.jsxs("table",{className:"table",children:[n.jsx("thead",{children:n.jsxs("tr",{children:[n.jsx("th",{children:"成员"}),n.jsx("th",{children:"部门"}),n.jsx("th",{children:"角色"}),n.jsx("th",{children:"最近活跃"})]})}),n.jsx("tbody",{children:vE.map(a=>n.jsxs("tr",{children:[n.jsx("td",{children:n.jsxs("div",{className:"row",children:[n.jsx("span",{className:"nav-avatar",style:{margin:0,width:28,height:28,fontSize:12},children:a.name[0]}),a.name]})}),n.jsx("td",{children:window.__hubDeptCell?window.__hubDeptCell(a):a.dept}),n.jsx("td",{children:n.jsx(le,{tone:a.role==="平台管理员"?"blue":"",children:a.role})}),n.jsx("td",{className:"faint",children:a.last})]},a.name))})]})]}):null,s==="roles"?n.jsxs("div",{className:"grid c2",children:[jE.map(a=>n.jsxs("div",{className:"card pad row",children:[n.jsx(dx,{size:20,color:"var(--primary)"}),n.jsxs("div",{className:"grow",children:[n.jsx("strong",{children:a.name}),n.jsx(De,{s:a.dev}),n.jsx("div",{className:"faint",children:a.desc})]}),n.jsx("button",{className:"btn sm ghost",children:"编辑"})]},a.name)),n.jsxs("div",{className:"card pad",style:{gridColumn:"1 / -1"},children:[n.jsxs("div",{className:"row",style:{marginBottom:8},children:[n.jsx(xx,{size:16}),n.jsx("strong",{children:"应用可见范围示例"})]}),n.jsxs("div",{className:"row wrap",children:[n.jsx(le,{tone:"blue",children:"智能客服助手 → 客服中心、外部访客"}),n.jsx(le,{tone:"blue",children:"合同风险审校 → 法务部、采购部"}),n.jsx(le,{tone:"blue",children:"制度问答助手 → 全员"})]})]})]}):null,s==="agent"?n.jsxs("div",{className:"col",style:{gap:16},children:[n.jsxs("div",{className:"card pad",children:[n.jsxs("div",{className:"row",children:[n.jsx(rx,{size:18,color:"var(--primary)"}),n.jsxs("strong",{className:"grow",children:["Agent 控制面 Token",n.jsx(De,{s:"ready"})]}),n.jsxs("button",{className:"btn sm primary",onClick:()=>e("Token 只显示一次，请立即复制"),children:[n.jsx(ot,{size:13}),"创建 Token"]})]}),n.jsx("p",{className:"faint",style:{margin:"6px 0 12px"},children:"外部 AI Agent（如 Claude Code、Codex）可通过同一套协议创建知识库、搭建和发布应用。"}),n.jsxs("table",{className:"table",children:[n.jsx("thead",{children:n.jsxs("tr",{children:[n.jsx("th",{children:"名称"}),n.jsx("th",{children:"权限"}),n.jsx("th",{children:"最近使用"})]})}),n.jsxs("tbody",{children:[n.jsxs("tr",{children:[n.jsx("td",{children:"FDE 交付 Agent"}),n.jsxs("td",{children:[n.jsx(le,{children:"apps:write"}),n.jsx(le,{children:"knowledge:write"})]}),n.jsx("td",{className:"faint",children:"今天 09:12"})]}),n.jsxs("tr",{children:[n.jsx("td",{children:"CI 评测机器人"}),n.jsx("td",{children:n.jsx(le,{children:"apps:evaluate"})}),n.jsx("td",{className:"faint",children:"昨天"})]})]})]})]}),n.jsx("div",{className:"code-block",children:`# 能力发现
curl -H "Authorization: Bearer $FDE_TOKEN" https://ai.example.com/api/v1/fde/capabilities

# 让 Agent 按需求生成 Chat Flow 草稿
curl -X POST https://ai.example.com/api/v1/fde/design -H "Authorization: Bearer $FDE_TOKEN" \\
  -d '{"brief":"法务部需要合同审校流程…","type":"chatflow"}'`}),n.jsxs("button",{className:"btn sm",style:{alignSelf:"flex-start"},onClick:()=>e("已复制"),children:[n.jsx(Hs,{size:13}),"复制示例"]})]}):null,s==="audit"?n.jsxs("table",{className:"table",children:[n.jsx("thead",{children:n.jsxs("tr",{children:[n.jsx("th",{children:"时间"}),n.jsx("th",{children:"操作人"}),n.jsx("th",{children:"动作"}),n.jsx("th",{children:"对象"})]})}),n.jsx("tbody",{children:(window.__hubAuditRows||[["10:42","周敏","发布版本 v12","智能客服助手"],["10:05","系统","同步网站 58 页","产品手册与 FAQ"],["09:30","陈晨","重新切块（按标题层级）","ES-200 用户手册"],["09:12","FDE 交付 Agent","创建草稿","项目周报生成"],["昨天","王律","运行评测 21/24","合同风险审校"]]).map(a=>n.jsx("tr",{children:a.map((o,c)=>n.jsx("td",{className:c===0?"faint":"",children:o},c))},a.join()))})]}):null]})}function kE(){const e=Je(),[s,i]=k.useState(window.__hubToolsTab||"tools"),[a,o]=k.useState(!1);return n.jsxs("div",{className:"page",children:[n.jsxs("div",{className:"page-head",children:[n.jsxs("div",{className:"grow",children:[n.jsx("h1",{children:"工具与模型"}),n.jsx("p",{children:"统一管理应用可用的模型和工具。工具一次接入，所有 Chat Flow 与 Agent 都能复用。"})]}),n.jsxs("div",{className:"row",children:[n.jsx("button",{className:"btn",onClick:()=>window.__hubSecrets&&window.__hubSecrets(),children:"密钥库"}),s!=="models"?n.jsx("button",{className:"btn",onClick:()=>window.__hubOpenGithubToolModal&&window.__hubOpenGithubToolModal(e),children:"从 GitHub 注册"}):null,s==="models"?n.jsxs("button",{className:"btn primary",children:[n.jsx(ot,{size:15}),"接入模型"]}):n.jsxs("button",{className:"btn primary",onClick:()=>o(!0),children:[n.jsx(ot,{size:15}),"新建工具"]})]})]}),n.jsx("div",{className:"tabs",style:{marginBottom:16},children:[["tools","工具库"],["accounts","服务账号"],["mcp","MCP 服务"],["flows","工作流插件"],["models","模型"]].map(([c,d])=>n.jsx("button",{className:`tab ${s===c?"active":""}`,onClick:()=>{window.__hubToolsTab=c,i(c)},children:d},c))}),s==="accounts"?n.jsx(window.HubToolAccountsTab||function(){return null},{toast:e}):null,s==="tools"?n.jsx("div",{className:"grid auto",children:ya.map(c=>n.jsxs("div",{className:"card pad hover",children:[n.jsxs("div",{className:"row",style:{alignItems:"flex-start"},children:[n.jsx("span",{className:"avatar-tile",style:{background:c.color},children:n.jsx(Kt,{name:c.icon,size:18})}),n.jsxs("div",{className:"grow",children:[n.jsx("strong",{children:c.name}),n.jsxs("div",{className:"row",style:{marginTop:4,flexWrap:"wrap"},children:[n.jsx(le,{children:c.kind}),c.status==="off"?n.jsx(le,{tone:"orange",children:"已停用"}):c.status==="beta"?n.jsx(le,{tone:"orange",children:"Beta"}):n.jsxs(le,{tone:"green",children:[n.jsx(fn,{size:11}),"可用"]}),c.requiresAuth?(c.defaultCredential?n.jsx(le,{tone:"blue",children:"账号："+c.defaultCredential.name}):c.authStatus==="configured"?n.jsx(le,{tone:"blue",children:"已绑密钥"}):n.jsx(le,{tone:"orange",children:"未配账号"})):null,n.jsx(De,{s:c.kind==="系统"?"partial":"todo"})]})]})]}),n.jsx("p",{className:"muted",style:{fontSize:13,margin:"10px 0"},children:c.desc}),n.jsxs("div",{className:"row faint",children:[n.jsxs("span",{children:["近 7 天调用 ",c.calls.toLocaleString()," 次"]}),n.jsx("span",{className:"grow"}),n.jsxs("span",{children:["被 ",c.used!=null?c.used:1," 个应用使用"]})]}),c.rawKind==="github"&&c.source?n.jsxs("div",{className:"row",style:{marginTop:10,paddingTop:8,borderTop:"1px solid var(--border)",fontSize:12,gap:8},children:[n.jsx("span",{className:"faint ellipsis grow",title:c.source.repo+"/"+c.source.path+"@"+c.source.commitSha,children:c.source.path+"@"+String(c.source.commitSha||"").slice(0,7)}),c.requiresAuth?n.jsx("button",{type:"button",className:"btn sm ghost",style:{padding:"0 6px",height:22,color:"var(--primary)"},onClick:()=>{window.__hubToolsTab="accounts",i("accounts")},children:"账号管理"}):null,n.jsx("a",{href:c.source.permalink,target:"_blank",rel:"noopener noreferrer",style:{color:"var(--primary)",textDecoration:"none",flex:"none"},children:"查看源码 ↗"}),n.jsx("button",{type:"button",className:"btn sm ghost",style:{padding:"0 6px",height:22},onClick:()=>window.__hubSyncGithubTool&&window.__hubSyncGithubTool(c.id,e),children:"同步"})]}):null]},c.id))}):null,s==="mcp"?n.jsxs("div",{className:"col",children:[[{name:"飞书开放平台 MCP",url:"https://mcp.feishu.cn/sse",tools:12,ok:!0},{name:"ERP 只读查询",url:"https://erp.example.com/mcp",tools:6,ok:!0},{name:"内部 BI",url:"https://bi.example.com/mcp",tools:3,ok:!1}].map(c=>n.jsxs("div",{className:"card pad row",children:[n.jsx(Fj,{size:20,color:"var(--primary)"}),n.jsxs("div",{className:"grow",children:[n.jsx("strong",{children:c.name}),n.jsx("div",{className:"faint mono",children:c.url})]}),n.jsxs(le,{children:[c.tools," 个工具"]}),c.ok?n.jsx(le,{tone:"green",children:"已连接"}):n.jsxs(le,{tone:"red",children:[n.jsx(Bs,{size:11}),"连接超时"]}),n.jsxs("button",{className:"btn sm",onClick:()=>e("已重新发现工具"),children:[n.jsx(cx,{size:13}),"刷新"]})]},c.name)),n.jsx(De,{s:"todo",note:"MCP 客户端"})]}):null,s==="flows"?n.jsxs("div",{className:"col",children:[n.jsx("p",{className:"muted",children:"已发布的 Chat Flow 可以封装成插件，供 Agent 或其他流程当作工具调用。"}),an.filter(c=>c.type==="chatflow").map(c=>n.jsxs("div",{className:"card pad row",children:[n.jsx(gx,{size:20,color:"var(--primary)"}),n.jsxs("div",{className:"grow",children:[n.jsx("strong",{children:c.name}),n.jsx("div",{className:"faint",children:c.desc})]}),n.jsx(le,{tone:c.status==="published"?"green":"",children:c.status==="published"?"可作为插件":"发布后可用"})]},c.id))]}):null,s==="models"?n.jsxs("table",{className:"table",children:[n.jsx("thead",{children:n.jsxs("tr",{children:[n.jsx("th",{children:"模型"}),n.jsx("th",{children:"服务商"}),n.jsx("th",{children:"类型"}),n.jsx("th",{children:"上下文"}),n.jsx("th",{children:"能力"}),n.jsx("th",{children:"状态"}),n.jsx("th",{})]})}),n.jsx("tbody",{children:Kr.map(c=>n.jsxs("tr",{children:[n.jsx("td",{children:n.jsx("strong",{children:c.name})}),n.jsx("td",{children:c.provider}),n.jsx("td",{children:n.jsx(le,{tone:"blue",children:c.type})}),n.jsx("td",{children:c.ctx}),n.jsx("td",{children:n.jsx("div",{className:"row wrap",style:{gap:4},children:c.tags.map(d=>n.jsx(le,{children:d},d))})}),n.jsx("td",{children:c.status==="ok"?n.jsx(le,{tone:"green",children:"已连通"}):n.jsx(le,{tone:"orange",children:"未验证"})}),n.jsx("td",{children:n.jsxs("div",{className:"row",style:{gap:6},children:[c.type==="对话"?n.jsx("button",{className:"btn sm ghost",onClick:()=>window.__hubDefaultModel&&window.__hubDefaultModel(c,e),children:"设为默认"}):null,n.jsx("button",{className:"btn sm ghost",onClick:()=>window.__hubTestModel?window.__hubTestModel(c,e):e(`${c.name} 连接正常`),children:"测试"})]})})]},c.name))})]}):null,n.jsxs(Un,{open:a,title:"新建 HTTP 工具",onClose:()=>o(!1),wide:!0,footer:n.jsxs(n.Fragment,{children:[n.jsx("button",{className:"btn",onClick:()=>o(!1),children:"取消"}),n.jsx("button",{className:"btn",children:"调试请求"}),n.jsx("button",{className:"btn primary",onClick:()=>{o(!1),e("工具已创建")},children:"保存"})]}),children:[n.jsxs("div",{className:"row",style:{marginBottom:14},children:[n.jsxs("button",{className:"btn sm",children:[n.jsx(dj,{size:14}),"从 OpenAPI 导入"]}),n.jsx("span",{className:"faint",children:"粘贴 Swagger / OpenAPI 文档，自动生成多个工具"})]}),n.jsxs("div",{className:"form-grid",children:[n.jsx(ae,{label:"工具名称",required:!0,children:n.jsx("input",{className:"input",defaultValue:"查询库存"})}),n.jsx(ae,{label:"鉴权",children:n.jsxs(n.Fragment,{children:[n.jsxs("select",{className:"select",children:[n.jsx("option",{children:"Bearer Token（从密钥库读取）"}),n.jsx("option",{children:"无"}),n.jsx("option",{children:"API Key Header"})]}),n.jsx("button",{type:"button",className:"btn sm",style:{marginTop:8},onClick:()=>window.__hubSecrets&&window.__hubSecrets(),children:"管理密钥"})]})})]}),n.jsx(ae,{label:"工具描述",required:!0,hint:"写给模型看：什么时候该调用",children:n.jsx("textarea",{className:"textarea",style:{minHeight:60},defaultValue:"按产品型号查询各仓库实时库存。用户询问「有没有货」「多久能发」时调用。"})}),n.jsx(ae,{label:"请求",children:n.jsxs("div",{className:"row",children:[n.jsxs("select",{className:"select",style:{width:100},children:[n.jsx("option",{children:"GET"}),n.jsx("option",{children:"POST"})]}),n.jsx("input",{className:"input mono",defaultValue:"https://erp.example.com/api/stock?sku={{sku}}"})]})}),n.jsx(ae,{label:"参数",hint:"模型会按此 Schema 生成参数",children:n.jsxs("table",{className:"table",style:{fontSize:13},children:[n.jsx("thead",{children:n.jsxs("tr",{children:[n.jsx("th",{children:"参数"}),n.jsx("th",{children:"类型"}),n.jsx("th",{children:"必填"}),n.jsx("th",{children:"说明"})]})}),n.jsxs("tbody",{children:[n.jsxs("tr",{children:[n.jsx("td",{className:"mono",children:"sku"}),n.jsx("td",{children:"string"}),n.jsx("td",{children:"是"}),n.jsx("td",{children:"产品型号，如 ES-200"})]}),n.jsxs("tr",{children:[n.jsx("td",{className:"mono",children:"warehouse"}),n.jsx("td",{children:"string"}),n.jsx("td",{children:"否"}),n.jsx("td",{children:"仓库编码，不填则查全部"})]})]})]})})]})]})}const NE=[{app:"app-report",title:"2026 年储能行业竞争格局分析",time:"09:58"},{app:"app-policy",title:"出差深圳住宿标准是多少",time:"昨天"},{app:"app-contract",title:"《年度框架采购合同-华东》审校",time:"昨天"},{app:"app-minutes",title:"10-24 产品评审会纪要",time:"10-24"}];function SE(){const e=new Date().getHours();return e<11?"早上好":e<13?"中午好":e<18?"下午好":"晚上好"}function bE(){var g;const e=Zt(),s=Je(),[i,a]=k.useState("all"),[o,c]=k.useState(""),[d,f]=k.useState(()=>window.__hubFavIds?window.__hubFavIds.slice():["app-policy","app-report"]),p=k.useMemo(()=>an.filter(m=>m.status!=="draft").filter(m=>i==="all"||m.scene===i).filter(m=>!o||`${m.name}${m.desc}`.includes(o)),[i,o]),y=m=>f(x=>x.includes(m)?x.filter(j=>j!==m):[...x,m]);return n.jsx("div",{className:"page",style:{background:"linear-gradient(180deg, #eef3ff 0, #fff 220px)"},children:n.jsxs("div",{style:{maxWidth:1240,margin:"0 auto"},children:[n.jsxs("div",{className:"row",style:{alignItems:"flex-end",marginTop:8},children:[n.jsxs("div",{className:"grow",children:[n.jsxs("h1",{style:{fontSize:24,fontWeight:600},children:[SE(),"，",(window.__hubUser&&window.__hubUser.name)||"周敏"]}),n.jsx("p",{className:"muted",style:{marginTop:6},children:"选择一个业务应用开始工作，或直接描述你要完成的事。"})]}),n.jsx(De,{s:"todo",note:"业务门户 + 收藏/最近"})]}),n.jsxs("form",{className:"search-box",style:{marginTop:18,maxWidth:720},onSubmit:m=>{m.preventDefault(),o&&e("/chat/app-policy")},children:[n.jsx(qn,{size:17}),n.jsx("input",{className:"input",style:{height:46,borderRadius:12,paddingLeft:38,fontSize:15,boxShadow:"var(--shadow)"},value:o,onChange:m=>c(m.target.value),placeholder:"搜索应用，例如「报告」「合同」「客服」"})]}),n.jsxs("div",{className:"row",style:{marginTop:28,alignItems:"flex-start",gap:24},children:[n.jsxs("div",{className:"grow",children:[n.jsx("div",{className:"grid c3",style:{marginTop:0,gridTemplateColumns:"repeat(5, minmax(0, 1fr))",gap:12},children:Vr.map(m=>{const x=an.filter(j=>j.scene===m.key&&j.status!=="draft").length;return n.jsxs("button",{className:"card hover",onClick:()=>a(i===m.key?"all":m.key),style:{padding:"12px 14px",textAlign:"left",borderColor:i===m.key?m.color:void 0,background:i===m.key?`${m.color}0d`:void 0},children:[n.jsxs("div",{className:"row",children:[n.jsx("span",{style:{width:4,height:16,borderRadius:2,background:m.color}}),n.jsx("strong",{children:m.name})]}),n.jsx("div",{className:"faint",style:{marginTop:6},children:m.desc}),n.jsxs("div",{style:{marginTop:8,fontSize:12,color:m.color,fontWeight:500},children:[x," 个应用"]})]},m.key)})}),n.jsxs("div",{className:"section-title",children:[i==="all"?"全部应用":(g=Vr.find(m=>m.key===i))==null?void 0:g.name,n.jsxs("small",{children:[p.length," 个"]})]}),n.jsx("div",{className:"grid c3",children:p.map(m=>{const x=Vr.find(j=>j.key===m.scene);return n.jsxs("article",{className:"card pad hover",onClick:()=>e(m.type==="custom"?`/custom/${m.templateKey||"civil_plan"}/${m.id}`:m.type==="workflow"?`/workflow/${m.id}`:`/chat/${m.id}`),children:[n.jsxs("div",{className:"row",style:{alignItems:"flex-start",gap:12},children:[n.jsx(On,{icon:m.icon,color:m.color,size:"lg"}),n.jsxs("div",{className:"grow",children:[n.jsx("strong",{style:{fontSize:15},className:"ellipsis",children:m.name}),n.jsxs("div",{className:"row",style:{marginTop:4},children:[n.jsx(le,{tone:jt[m.type].color,children:jt[m.type].tag}),m.status==="testing"?n.jsx(le,{tone:"orange",children:"内测"}):null]})]}),n.jsx("button",{className:"btn ghost sm icon","aria-label":d.includes(m.id)?"取消收藏":"收藏",onClick:j=>{j.stopPropagation(),window.__hubToggleFav?window.__hubToggleFav(m,d,f,s):(y(m.id),s(d.includes(m.id)?"已取消收藏":"已加入收藏"))},children:n.jsx(am,{size:16,fill:d.includes(m.id)?"#fdb022":"none",color:d.includes(m.id)?"#fdb022":"currentColor"})})]}),n.jsx("p",{className:"muted clamp-2",style:{fontSize:13,marginTop:10,minHeight:42},children:m.desc}),n.jsxs("div",{className:"row faint",style:{marginTop:12},children:[n.jsx("span",{className:"dot",style:{color:x.color}}),n.jsx("span",{children:x.name}),n.jsx("span",{children:"·"}),n.jsxs("span",{children:[m.stats.users7d.toLocaleString()," 人在用"]}),n.jsx("span",{className:"grow"}),n.jsxs("span",{style:{color:"var(--primary)",display:"inline-flex",alignItems:"center",gap:4,fontSize:13},children:["开始使用",n.jsx(la,{size:14})]})]})]},m.id)})}),p.length?null:n.jsx("div",{className:"empty",children:"没有匹配的应用，换个关键词试试。"})]}),n.jsxs("aside",{style:{width:300,flex:"none",display:"flex",flexDirection:"column",gap:16,marginTop:2},children:[n.jsxs("div",{className:"card pad",children:[n.jsxs("div",{className:"row",style:{fontWeight:600,marginBottom:6},children:[n.jsx(am,{size:16,color:"#fdb022"}),"我的收藏"]}),d.map(m=>an.find(x=>x.id===m)).filter(Boolean).map(m=>n.jsxs("div",{className:"list-row",style:{cursor:"pointer",padding:"10px 0"},onClick:()=>e(m.type==="workflow"?`/workflow/${m.id}`:`/chat/${m.id}`),children:[n.jsx(On,{icon:m.icon,color:m.color,size:"sm"}),n.jsx("span",{className:"grow ellipsis",children:m.name}),n.jsx(la,{size:14,className:"muted"})]},m.id)),d.length?null:n.jsx("p",{className:"faint",children:"点击应用卡片右上角的星标收藏。"})]}),n.jsxs("div",{className:"card pad",children:[n.jsxs("div",{className:"row",style:{fontWeight:600,marginBottom:6},children:[n.jsx(sj,{size:16,className:"muted"}),"最近使用"]}),NE.map(m=>{const x=an.find(j=>j.id===m.app);return n.jsxs("div",{className:"list-row",style:{cursor:"pointer",padding:"10px 0",alignItems:"flex-start"},onClick:()=>e(x.type==="workflow"?`/workflow/${x.id}`:`/chat/${x.id}`),children:[n.jsx(On,{icon:x.icon,color:x.color,size:"sm"}),n.jsxs("div",{className:"grow",children:[n.jsx("div",{className:"ellipsis",style:{fontSize:13},children:m.title}),n.jsxs("div",{className:"faint",children:[x.name," · ",m.time]})]})]},m.title)})]}),n.jsxs("div",{className:"card pad",style:{background:"linear-gradient(135deg, #f0f4ff, #f4f3ff)",borderColor:"var(--primary-100)"},children:[n.jsxs("div",{className:"row",style:{fontWeight:600},children:[n.jsx(Wj,{size:16,color:"var(--primary)"}),"本月业务沉淀"]}),n.jsxs("div",{className:"grid c2",style:{gap:12,marginTop:12},children:[n.jsxs("div",{children:[n.jsx("div",{className:"faint",children:"应用调用"}),n.jsx("strong",{style:{fontSize:20},children:(window.__hubMonth&&window.__hubMonth.runs)||"4.2 万"})]}),n.jsxs("div",{children:[n.jsx("div",{className:"faint",children:"覆盖员工"}),n.jsx("strong",{style:{fontSize:20},children:(window.__hubMonth&&window.__hubMonth.users)||"1,286"})]}),n.jsxs("div",{children:[n.jsx("div",{className:"faint",children:"新增知识"}),n.jsx("strong",{style:{fontSize:20},children:(window.__hubMonth&&window.__hubMonth.chunks)||"2,914 条"})]}),n.jsxs("div",{children:[n.jsx("div",{className:"faint",children:"估算节省"}),n.jsx("strong",{style:{fontSize:20},children:(window.__hubMonth&&window.__hubMonth.saved)||"3,180 h"})]})]})]}),n.jsxs("button",{className:"card pad hover",style:{textAlign:"left",display:"flex",gap:10,alignItems:"center"},onClick:()=>e("/apps?create=1"),children:[n.jsx(kj,{size:20,color:"#f79009"}),n.jsxs("div",{className:"grow",children:[n.jsx("strong",{children:"没有合适的应用？"}),n.jsx("div",{className:"faint",children:"描述需求，AI 帮你生成第一版"})]}),n.jsx(la,{size:16,className:"muted"})]})]})]})]})})}function CE(){return n.jsxs(q0,{children:[n.jsx(xt,{path:"/workbench",element:n.jsx(Sn,{children:n.jsx(bE,{})})}),n.jsx(xt,{path:"/chat/:appId",element:n.jsx(Sn,{children:n.jsx(XC,{})})}),n.jsx(xt,{path:"/workflow/:appId",element:n.jsx(Sn,{children:n.jsx(window.__hubWorkflowRunPage||function(){return null},{})})}),n.jsx(xt,{path:"/custom/civil_plan/:appId",element:n.jsx(Sn,{children:n.jsx(window.HubCivilPlanApp||function(){return null},{})})}),n.jsx(xt,{path:"/custom/:appId",element:n.jsx(Sn,{children:n.jsx(window.HubCivilPlanApp||function(){return null},{})})}),n.jsx(xt,{path:"/apps",element:n.jsx(Sn,{children:n.jsx(qC,{})})}),n.jsx(xt,{path:"/apps/:appId",element:n.jsx(Sn,{children:n.jsx(OC,{})})}),n.jsx(xt,{path:"/knowledge",element:n.jsx(Sn,{children:n.jsx(uE,{})})}),n.jsx(xt,{path:"/knowledge/:kbId/import",element:n.jsx(Sn,{children:n.jsx(rE,{})})}),n.jsx(xt,{path:"/knowledge/:kbId/*",element:n.jsx(Sn,{children:n.jsx(dE,{})})}),n.jsx(xt,{path:"/tools",element:n.jsx(Sn,{children:n.jsx(kE,{})})}),n.jsx(xt,{path:"/insights",element:n.jsx(Sn,{children:n.jsx(aE,{})})}),n.jsx(xt,{path:"/settings",element:n.jsx(Sn,{children:n.jsx(wE,{})})}),n.jsx(xt,{path:"*",element:n.jsx(u2,{to:"/workbench",replace:!0})})]})}/* 接在老师打包脚本后面：登录，并把列表换成 /api。画面仍是老师的组件。 */
const hubRoot = dv.createRoot(document.getElementById("root"));

function hubRenderNode(node) {
  hubRoot.render(n.jsx(k.StrictMode, { children: node }));
}

function hubRenderShell() {
  hubRoot.render(n.jsx(k.StrictMode, { children: n.jsx(I2, { children: n.jsx(Qj, { children: n.jsx(Gj, { children: n.jsx(CE, {}) }) }) }) }));
}

window.__hubRender = hubRenderShell;

function hubDetail(data) {
  if (!data || typeof data.detail !== "string" || !data.detail) return "请求失败";
  return data.detail;
}

function hubSafe(text) {
  return String(text || "")
    .replace(/sk-[A-Za-z0-9_-]{6,}/g, "sk-***")
    .replace(/zs-app-[A-Za-z0-9_-]+/g, "zs-app-***")
    .replace(/zs-share-[A-Za-z0-9_-]+/g, "zs-share-***")
    .replace(/Bearer\s+\S+/gi, "Bearer ***")
    .slice(0, 80);
}

async function hubApi(method, path, body) {
  if (window.__hubApiMock) return window.__hubApiMock(method, path, body);
  const opts = { method, credentials: "same-origin" };
  if (body !== undefined) {
    opts.headers = { "Content-Type": "application/json" };
    opts.body = JSON.stringify(body);
  }
  const res = await fetch("/api" + path, opts);
  const text = await res.text();
  let data = null;
  if (text) {
    try { data = JSON.parse(text); } catch { data = null; }
  }
  if (!res.ok) {
    if (res.status === 401 && path !== "/auth/login") window.__hubNeedLogin = true;
    const err = new Error(hubDetail(data));
    err.status = res.status;
    throw err;
  }
  return data;
}

async function hubTry(path) {
  try {
    return { ok: true, data: await hubApi("GET", path) };
  } catch (err) {
    return { ok: false, status: err.status || 0, message: err.message };
  }
}

function hubFill(list, items) {
  list.splice(0, list.length, ...items);
}

function hubShort(iso) {
  if (!iso) return "还没有";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return String(iso).slice(0, 16);
  const zone = "Asia/Shanghai";
  const dayKey = (value) => new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(value);
  const day = dayKey(date);
  const today = dayKey(new Date());
  if (day === today) {
    return new Intl.DateTimeFormat("zh-CN", { timeZone: zone, hour: "2-digit", minute: "2-digit", hour12: false }).format(date);
  }
  if (day === dayKey(new Date(Date.now() - 86400000))) return "昨天";
  return new Intl.DateTimeFormat("zh-CN", { timeZone: zone, month: "numeric", day: "numeric" }).format(date);
}

function hubCount(value) {
  const number = Number(value) || 0;
  if (number >= 10000) {
    const wan = number / 10000;
    const text = wan >= 10 ? String(Math.round(wan)) : String(Math.round(wan * 10) / 10);
    return text.replace(/\.0$/, "") + " 万";
  }
  return number.toLocaleString("zh-CN");
}

function hubSize(bytes) {
  const number = Number(bytes) || 0;
  if (!number) return "—";
  if (number < 1024) return number + " B";
  if (number < 1048576) return Math.round(number / 1024) + " KB";
  return (Math.round(number / 104857.6) / 10) + " MB";
}

function hubExtendTypes() {
  Ki.policy = { name: "制度", desc: "制度文件" };
  Ki.product = { name: "产品", desc: "产品资料" };
  Ki.faq = { name: "问答", desc: Ki.qa.desc };
  Ki.contract = { name: "合同", desc: "合同条款" };
  S0.policy = S0.general;
  S0.product = S0.general;
  S0.faq = S0.qa;
  S0.contract = S0.general;
  cE.policy = "ready";
  cE.product = "ready";
  cE.faq = "partial";
  cE.contract = "ready";
}

const HUB_SCENE = { report: "report", service: "service", compliance: "review", marketing: "marketing", office: "office" };
const HUB_ICON = { article: "FileText", report: "NotebookPen", qa: "MessagesSquare", copy: "Megaphone", minutes: "CalendarCheck", robot: "Headset" };
const HUB_ROLE = { admin: "平台管理员", developer: "应用开发者", manager: "知识库管理员", user: "业务使用者" };
const HUB_HEALTH = { healthy: "ok", building: "building", failed: "failed", empty: "empty", pending: "pending" };
const HUB_DOC_STATUS = { ready: "ready", building: "indexing", failed: "failed", uploaded: "queued" };
const HUB_PALETTE = ["#3370ff", "#12b76a", "#f79009", "#7a5af8", "#0e9384", "#dd2590"];

function hubColor(value) {
  return /^#[0-9a-fA-F]{6}$/.test(value || "") ? value : "#3370ff";
}

function hubToApp(app) {
  const stats = app.stats || {};
  return {
    id: app.id,
    name: app.name || "未命名应用",
    desc: app.description || "",
    type: app.type === "chatflow" || app.type === "agent" || app.type === "simple" || app.type === "workflow" || app.type === "custom" ? app.type : "simple",
    templateKey: app.templateKey || "",
    scene: HUB_SCENE[app.scene] || "office",
    status: app.status === "published" || app.status === "testing" || app.status === "draft" ? app.status : "draft",
    icon: HUB_ICON[app.icon] || "Sparkles",
    color: hubColor(app.color),
    rawIcon: app.icon || "robot",
    rawColor: app.color || "#6757e8",
    builtin: !!app.builtin,
    canEdit: app.canEdit !== false,
    canUse: app.canUse !== false,
    hasManualStart: app.hasManualStart !== false,
    version: app.liveVersion ? "v" + app.liveVersion : "",
    owner: [app.deptName, app.ownerName].filter(Boolean).join(" · ") || (app.builtin ? "系统" : "—"),
    updatedAt: hubShort(app.updatedAt),
    knowledge: [],
    model: "",
    stats: {
      runs7d: Number(stats.runs7d) || 0,
      users7d: Number(stats.users7d) || 0,
      satisfaction: typeof stats.satisfaction === "number" ? stats.satisfaction : null,
    },
  };
}

function hubToKb(kb) {
  const docs = Array.isArray(kb.documents) ? kb.documents : [];
  return {
    id: kb.id,
    name: kb.name || "未命名知识库",
    desc: kb.description || "",
    type: Ki[kb.type] ? kb.type : "general",
    color: hubColor(kb.color),
    collections: kb.documentCount != null ? kb.documentCount : docs.length,
    chunks: Number(kb.chunkCount) || 0,
    embedding: kb.embeddingModelName || "未设置",
    updatedAt: hubShort(kb.updatedAt),
    health: HUB_HEALTH[kb.health] || "empty",
    usedBy: (kb.usedByApps || []).map((item) => item.id).filter(Boolean),
  };
}

function hubToDoc(doc) {
  const status = HUB_DOC_STATUS[doc.status] || "queued";
  return {
    id: doc.id,
    name: doc.name || "未命名文件",
    source: "file",
    method: "auto",
    chunks: Number(doc.chunkCount) || 0,
    size: hubSize(doc.size),
    status,
    progress: status === "indexing" ? 40 : 0,
    updatedAt: hubShort(doc.selectedAt || doc.updatedAt),
    tags: [],
  };
}

function hubToTool(tool, index) {
  return {
    id: tool.id,
    key: tool.key || "",
    name: tool.name || "未命名工具",
    kind: tool.kind === "system" ? "系统" : (tool.kind === "github" ? "GitHub" : "HTTP"),
    rawKind: tool.kind || "http",
    category: tool.category || "",
    source: tool.source || null,
    outputs: tool.outputs || [],
    requiresAuth: !!tool.requiresAuth,
    authStatus: tool.authStatus || "none",
    credentials: tool.credentials || [],
    defaultCredential: tool.defaultCredential || null,
    config: tool.config || {},
    desc: tool.description || "",
    icon: tool.kind === "system" ? "Sparkles" : (tool.kind === "github" ? "GitBranch" : "PackageSearch"),
    color: HUB_PALETTE[index % HUB_PALETTE.length],
    calls: Number(tool.stats && tool.stats.calls7d) || 0,
    used: Number(tool.stats && tool.stats.usedByApps) || 0,
    status: tool.enabled === false ? "off" : "ok",
  };
}

function hubCtx(value, dims) {
  if (value) {
    if (value >= 1024) {
      const k = value / 1024;
      return (k >= 10 ? Math.round(k) : Math.round(k * 10) / 10) + "K";
    }
    return String(value);
  }
  if (dims) return dims + " 维";
  return "—";
}

function hubToModel(model, providers) {
  const provider = providers[model.providerId] || {};
  const tags = Array.isArray(model.tags) ? model.tags.slice() : [];
  if (model.isDefault && !tags.includes("默认对话")) tags.unshift("默认对话");
  if (model.supportsTools && !tags.includes("工具调用")) tags.push("工具调用");
  if (model.supportsVision && !tags.includes("看图")) tags.push("看图");
  const cap = { llm: "对话", embedding: "向量", rerank: "重排" }[model.capability] || "模型";
  return {
    id: model.id,
    name: model.displayName || model.modelId || "未命名模型",
    provider: provider.name || "—",
    type: cap,
    ctx: hubCtx(model.contextWindow, model.dims),
    status: provider.connectionStatus === "connected" ? "ok" : "unknown",
    tags,
  };
}

function hubBlankMetrics() {
  return {
    runs: "—", users: "—", satisfaction: "—", hit: "—", handoff: "—",
    dRuns: "—", dUsers: "—", dSat: "—", dHit: "—", dHand: "—",
    downRuns: false, downUsers: false, downSat: false, downHit: false, downHand: false,
  };
}

function hubDelta(value, point) {
  if (value == null || Number.isNaN(Number(value))) return "—";
  const sign = value > 0 ? "+" : "";
  return sign + value + (point ? "pt" : "%");
}

function hubApplyMetrics(overview) {
  const metrics = (overview && overview.metrics) || {};
  const deltas = (overview && overview.deltas) || {};
  const pct = (value) => (value == null ? "—" : value + "%");
  window.__hubMetricSrc = {
    runs: metrics.runs == null ? "—" : Number(metrics.runs).toLocaleString("zh-CN"),
    users: metrics.users == null ? "—" : Number(metrics.users).toLocaleString("zh-CN"),
    satisfaction: pct(metrics.satisfaction),
    hit: pct(metrics.hitRate),
    handoff: pct(metrics.handoffRate),
    dRuns: hubDelta(deltas.runs, false),
    dUsers: hubDelta(deltas.users, false),
    dSat: hubDelta(deltas.satisfaction, true),
    dHit: hubDelta(deltas.hitRate, true),
    dHand: hubDelta(deltas.handoffRate, true),
    downRuns: (deltas.runs || 0) < 0,
    downUsers: (deltas.users || 0) < 0,
    downSat: (deltas.satisfaction || 0) < 0,
    downHit: (deltas.hitRate || 0) < 0,
    downHand: (deltas.handoffRate || 0) > 0,
  };
  const daily = (overview && overview.daily) || [];
  hubFill(N0, daily.length ? daily.map((row) => ({ d: String(row.date || "").slice(5), v: row.runs || 0 })) : [{ d: "—", v: 0 }]);
}

async function hubLoadInsights(range) {
  window.__hubCompare = range === "30d" ? "较上期 " : "较上周 ";
  window.__hubRangeLabel = range === "30d" ? "最近 30 天" : "最近 7 天";
  const [overview, gaps, issues] = await Promise.all([
    hubTry("/insights/overview?range=" + range),
    hubTry("/insights/knowledge-gaps?range=" + range),
    hubTry("/insights/recent-issues?range=" + range),
  ]);
  if (overview.ok) hubApplyMetrics(overview.data);
  else {
    window.__hubMetricSrc = hubBlankMetrics();
    hubFill(N0, [{ d: "—", v: 0 }]);
  }
  hubFill(tw, overview.ok || gaps.ok ? ((gaps.data && gaps.data.items) || []).map((item) => ({
    q: item.question,
    count: item.count,
    app: (item.apps && item.apps[0] && item.apps[0].name) || "—",
    kb: (item.suggestedKnowledgeBases && item.suggestedKnowledgeBases[0] && item.suggestedKnowledgeBases[0].name) || "—",
  })) : []);
  window.__hubIssues = (issues.ok ? issues.data.items : []).map((item) => ({
    id: item.logId,
    app: item.appId,
    question: item.question,
    time: hubShort(item.createdAt),
    feedback: item.kind === "down" ? "bad" : "",
    status: item.kind === "handoff" ? "handoff" : "ok",
  }));
}

async function hubLoadAll() {
  window.__hubNeedLogin = false;
  window.__hubPrompts = {};
  window.__hubSavedAt = {};
  window.__hubHits = [];
  window.__hubRetrieveHistory = [];
  window.__hubShare = {};
  window.__hubShareId = {};
  window.__hubShareInfo = {};
  window.__hubWriteTools = window.__hubWriteTools || {};
  window.__hubKeys = {};
  Object.keys(UC).forEach((key) => { delete UC[key]; });
  const [appsRes, boardRes, kbRes, toolsRes, modelsRes, providersRes, usersRes, auditRes] = await Promise.all([
    hubTry("/apps"),
    hubTry("/workbench"),
    hubTry("/knowledge-bases"),
    hubTry("/tools"),
    hubTry("/models"),
    hubTry("/providers"),
    hubTry("/users"),
    hubTry("/audit-logs?limit=50"),
  ]);
  const apps = appsRes.ok ? appsRes.data.map(hubToApp) : [];
  hubFill(an, apps);
  const names = {};
  if (appsRes.ok) appsRes.data.forEach((item) => { names[item.id] = item.name; });
  window.__hubAppNames = names;
  if (appsRes.ok) {
    await Promise.all(appsRes.data.map(async (app) => {
      const draft = await hubTry("/apps/" + encodeURIComponent(app.id) + "/draft");
      if (draft.ok && draft.data) {
        if (draft.data.savedAt) window.__hubSavedAt[app.id] = draft.data.savedAt;
        if (draft.data.draft) window.__hubPrompts[app.id] = draft.data.draft.prompt || "";
      }
      await hubLoadChannels(app.id);
    }));
  }
  const favIds = boardRes.ok ? (boardRes.data.favorites || []).map((item) => item.id).filter((id) => apps.some((item) => item.id === id)) : [];
  window.__hubFavIds = favIds;
  const recent = boardRes.ok ? (boardRes.data.recent || []).filter((item) => apps.some((app) => app.id === item.appId)).map((item) => ({
    app: item.appId,
    title: item.title || "未命名对话",
    time: hubShort(item.updatedAt),
  })) : [];
  hubFill(NE, recent);
  const month = boardRes.ok ? (boardRes.data.month || {}) : {};
  window.__hubMonth = boardRes.ok ? {
    runs: hubCount(month.runs),
    users: hubCount(month.users),
    chunks: hubCount(month.newChunks) + " 条",
    saved: "—",
  } : { runs: "—", users: "—", chunks: "—", saved: "—" };
  const docs = {};
  const docById = {};
  const kbs = kbRes.ok ? kbRes.data.map((kb) => {
    const row = hubToKb(kb);
    const files = (kb.documents || []).map(hubToDoc);
    docs[row.id] = files;
    files.forEach((file) => { docById[file.id] = file; });
    (kb.usedByApps || []).forEach((item) => { if (item.id && item.name) names[item.id] = item.name; });
    return row;
  }) : [];
  window.__hubDocs = docs;
  window.__hubDocById = docById;
  hubFill(Oa, kbs);
  hubFill(ya, toolsRes.ok ? toolsRes.data.map(hubToTool) : []);
  const providers = {};
  if (providersRes.ok) providersRes.data.forEach((item) => { providers[item.id] = item; });
  hubFill(Kr, modelsRes.ok ? modelsRes.data.map((item) => hubToModel(item, providers)) : []);
  const deptRes = await hubTry("/departments");
  window.__hubDepts = deptRes.ok ? (deptRes.data || []) : [];
  hubFill(vE, usersRes.ok ? usersRes.data.map((item) => ({
    id: item.id,
    name: item.name || "—",
    dept: item.deptName || "未分配",
    deptId: item.deptId || "",
    role: HUB_ROLE[item.role] || "—",
    last: item.lastActiveAt ? hubShort(item.lastActiveAt) : "还没有",
  })) : []);
  window.__hubAuditRows = auditRes.ok
    ? auditRes.data.map((item) => [hubShort(item.createdAt), item.userName || "—", item.action || "—", item.targetName || "—"])
    : [["—", "—", "只有平台管理员可以查看", "—"]];
  await hubLoadInsights("7d");
}

window.__hubCardsFn = function hubCards() {
  const src = window.__hubMetricSrc;
  if (!src) return null;
  return [
    { icon: n.jsx(Xj, { size: 15 }), label: "调用次数", value: src.runs, delta: src.dRuns, down: src.downRuns },
    { icon: n.jsx(xx, { size: 15 }), label: "活跃用户", value: src.users, delta: src.dUsers, down: src.downUsers },
    { icon: n.jsx(ef, { size: 15 }), label: "满意度", value: src.satisfaction, delta: src.dSat, down: src.downSat },
    { icon: n.jsx(bj, { size: 15 }), label: "知识命中率", value: src.hit, delta: src.dHit, down: src.downHit },
    { icon: n.jsx(vl, { size: 15 }), label: "转人工率", value: src.handoff, delta: src.dHand, down: src.downHand },
  ];
};

window.__hubSetRange = async (label) => {
  await hubLoadInsights(String(label).indexOf("30") >= 0 ? "30d" : "7d");
  if (window.__hubRender) window.__hubRender();
};

window.__hubToggleFav = async (app, current, setFav, toast) => {
  const on = current.includes(app.id);
  const next = on ? current.filter((id) => id !== app.id) : current.concat(app.id);
  window.__hubFavIds = next;
  setFav(next);
  toast(on ? "已取消收藏" : "已加入收藏");
  try {
    await hubApi(on ? "DELETE" : "POST", "/apps/" + encodeURIComponent(app.id) + "/favorite");
  } catch (err) {
    window.__hubFavIds = current.slice();
    setFav(current.slice());
    toast(err.message || "收藏没有保存");
  }
};

window.__hubCreateKb = async (type, name, close, toast, go) => {
  close();
  const map = { general: "general", qa: "faq" };
  const trimmed = String(name || "").trim();
  if (!map[type]) {
    toast("已创建「" + trimmed + "」，下一步导入数据");
    go("/knowledge/" + ((Oa[0] && Oa[0].id) || "kb-product") + "/import");
    return;
  }
  try {
    const created = await hubApi("POST", "/knowledge-bases", { name: trimmed, description: "", type: map[type] });
    const row = hubToKb(created);
    Oa.unshift(row);
    window.__hubDocs[row.id] = [];
    toast("已创建「" + trimmed + "」，下一步导入数据");
    go("/knowledge/" + created.id + "/import");
  } catch (err) {
    toast(err.message || "创建失败");
  }
};

window.__hubTestModel = async (model, toast) => {
  if (!model || !model.id) {
    toast("这个模型还不能测试");
    return;
  }
  toast("正在测试…");
  try {
    const result = await hubApi("POST", "/models/" + encodeURIComponent(model.id) + "/test");
    toast(model.name + "：" + hubSafe(result && result.message ? result.message : "连接正常"));
  } catch (err) {
    toast(hubSafe(err.message || "测试失败"));
  }
};

window.__hubLogout = async () => {
  if (!window.confirm("退出登录？")) return;
  try { await hubApi("POST", "/auth/logout"); } catch { /* 退出失败也回到登录页 */ }
  window.location.reload();
};

function hubLoginView({ onDone, initialError }) {
  const [account, setAccount] = k.useState("");
  const [password, setPassword] = k.useState("");
  const [error, setError] = k.useState(initialError || "");
  const [busy, setBusy] = k.useState(false);
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = await hubApi("POST", "/auth/login", { account: account.trim(), password });
      setPassword("");
      await onDone(data.user);
    } catch (err) {
      setError(err.message || "登录失败");
    } finally {
      setBusy(false);
    }
  };
  return n.jsx("div", { className: "login-wrap", children: n.jsxs("form", { className: "card login-card", onSubmit: submit, children: [
    n.jsx("div", { className: "nav-logo", children: "枢" }),
    n.jsx("h1", { style: { fontSize: 22, fontWeight: 600 }, children: "登录知枢" }),
    n.jsx("p", { className: "muted", style: { margin: "6px 0 18px" }, children: "使用账号进入工作台。" }),
    n.jsx("div", { className: "faint", style: { marginBottom: 6 }, children: "账号" }),
    n.jsx("input", { className: "input", "aria-label": "账号", autoComplete: "username", value: account, onChange: (event) => setAccount(event.target.value) }),
    n.jsx("div", { className: "faint", style: { margin: "12px 0 6px" }, children: "密码" }),
    n.jsx("input", { className: "input", type: "password", "aria-label": "密码", autoComplete: "current-password", value: password, onChange: (event) => setPassword(event.target.value) }),
    error ? n.jsx("p", { style: { color: "var(--red)", marginTop: 10, fontSize: 13 }, children: error }) : null,
    n.jsx("button", { className: "btn primary", type: "submit", disabled: busy || !account.trim() || !password, children: busy ? "正在登录…" : "登录" }),
  ] }) });
}

function hubPasswordView({ user, onDone }) {
  const [oldPassword, setOld] = k.useState("");
  const [nextPassword, setNext] = k.useState("");
  const [again, setAgain] = k.useState("");
  const [error, setError] = k.useState("");
  const [busy, setBusy] = k.useState(false);
  const submit = async (event) => {
    event.preventDefault();
    if (nextPassword.length < 8) { setError("密码至少 8 位"); return; }
    if (nextPassword !== again) { setError("两次输入的新密码不一致"); return; }
    if (nextPassword === oldPassword) { setError("新密码不能和原密码一样"); return; }
    setBusy(true);
    setError("");
    try {
      await hubApi("POST", "/me/password", { oldPassword, newPassword: nextPassword });
      setOld("");
      setNext("");
      setAgain("");
      await onDone({ ...user, mustChangePassword: false });
    } catch (err) {
      setError(err.message || "没有改成");
    } finally {
      setBusy(false);
    }
  };
  return n.jsx("div", { className: "login-wrap", children: n.jsxs("form", { className: "card login-card", onSubmit: submit, children: [
    n.jsx("div", { className: "nav-logo", children: "枢" }),
    n.jsx("h1", { style: { fontSize: 22, fontWeight: 600 }, children: "先改密码" }),
    n.jsx("p", { className: "muted", style: { margin: "6px 0 18px" }, children: (user && user.name ? user.name + "，" : "") + "还在用初始密码，改完才能进入工作台。" }),
    n.jsx("div", { className: "faint", style: { marginBottom: 6 }, children: "原密码" }),
    n.jsx("input", { className: "input", type: "password", "aria-label": "原密码", autoComplete: "current-password", value: oldPassword, onChange: (event) => setOld(event.target.value) }),
    n.jsx("div", { className: "faint", style: { margin: "12px 0 6px" }, children: "新密码" }),
    n.jsx("input", { className: "input", type: "password", "aria-label": "新密码", autoComplete: "new-password", value: nextPassword, onChange: (event) => setNext(event.target.value) }),
    n.jsx("div", { className: "faint", style: { margin: "12px 0 6px" }, children: "再输入一次" }),
    n.jsx("input", { className: "input", type: "password", "aria-label": "再输入一次新密码", autoComplete: "new-password", value: again, onChange: (event) => setAgain(event.target.value) }),
    error ? n.jsx("p", { style: { color: "var(--red)", marginTop: 10, fontSize: 13 }, children: error }) : null,
    n.jsx("button", { className: "btn primary", type: "submit", disabled: busy || !oldPassword || !nextPassword || !again, children: busy ? "正在保存…" : "保存并进入" }),
  ] }) });
}

async function hubEnter(user) {
  window.__hubUser = user;
  if (user && user.mustChangePassword) {
    hubRenderNode(n.jsx(hubPasswordView, { user, onDone: hubEnter }));
    return;
  }
  hubRenderNode(n.jsx("div", { className: "login-wrap", children: "正在读取工作台…" }));
  try {
    await hubLoadAll();
  } catch (err) {
    hubRenderNode(n.jsx(hubLoginView, { onDone: hubEnter, initialError: err.message || "读取失败" }));
    return;
  }
  if (window.__hubNeedLogin) {
    window.__hubNeedLogin = false;
    hubRenderNode(n.jsx(hubLoginView, { onDone: hubEnter }));
    return;
  }
  window.__hubLive = true;
  hubRenderShell();
}

function hubApplyApp(raw) {
  if (!raw || !raw.id) return;
  const row = hubToApp(raw);
  const index = an.findIndex((item) => item.id === row.id);
  if (index >= 0) an.splice(index, 1, row);
  else an.unshift(row);
  window.__hubAppNames[row.id] = row.name;
}

const HUB_TEMPLATE = {
  "研究报告撰写": "flow-report",
  "经营分析周报": "weekly-report",
  "智能客服": "service-agent",
  "合同风险审校": "flow-contract",
  "制度问答": "policy-qa",
  "多渠道文案": "marketing-copy",
  "会议纪要": "meeting-minutes",
};

const HUB_SCENE_BACK = { report: "report", service: "service", review: "compliance", marketing: "marketing", office: "office" };

window.__hubSavedLabel = (id) => {
  const at = window.__hubSavedAt && window.__hubSavedAt[id];
  return at ? "草稿已保存 " + hubShort(at) : "草稿尚未保存";
};

async function hubRememberPrompt(appId) {
  const draft = await hubTry("/apps/" + encodeURIComponent(appId) + "/draft");
  if (draft.ok && draft.data) {
    if (draft.data.savedAt) window.__hubSavedAt[appId] = draft.data.savedAt;
    if (draft.data.draft) window.__hubPrompts[appId] = draft.data.draft.prompt || "";
  }
}

window.__hubCreateFromTemplate = async (card, toast, go) => {
  const key = HUB_TEMPLATE[card.name];
  try {
    let created;
    if (key) {
      created = await hubApi("POST", "/apps/from-template/" + encodeURIComponent(key), { name: card.name });
    } else {
      created = await hubApi("POST", "/apps", {
        name: card.name,
        description: card.desc || "",
        type: card.type || "simple",
        scene: HUB_SCENE_BACK[card.scene] || "office",
      });
    }
    hubApplyApp(created);
    await hubRememberPrompt(created.id);
    toast(key ? "已从模板创建「" + card.name + "」" : "已创建「" + card.name + "」");
    go("/apps/" + created.id);
  } catch (err) {
    toast(err.message || "创建失败");
  }
};

window.__hubCreateBlank = async (type, toast, go) => {
  const name = String(window.__hubNewAppName || "").trim();
  if (!name) {
    toast("请填写应用名称");
    return;
  }
  try {
    const created = await hubApi("POST", "/apps", {
      name,
      description: type === "custom" ? "基于 GB 50300 分部分项工程体系与四段式工程事实锁死 Agent，支持项目资料 MinerU 精洗、平台规范库融合与 Word 导出。" : "",
      type: type || "simple",
      templateKey: type === "custom" ? "civil_plan" : undefined,
      scene: HUB_SCENE_BACK[window.__hubNewAppScene] || "office",
    });
    hubApplyApp(created);
    await hubRememberPrompt(created.id);
    window.__hubNewAppName = "";
    toast("已创建「" + name + "」");
    go(created.type === "custom" ? "/custom/" + (created.templateKey || "civil_plan") + "/" + created.id : "/apps/" + created.id);
  } catch (err) {
    toast(err.message || "创建失败");
  }
};

window.__hubPublish = async (app, toast, close) => {
  const note = String(window.__hubPublishNote || "").trim();
  if (!note) {
    toast("请写一句版本说明");
    return;
  }
  const path = "/apps/" + encodeURIComponent(app.id) + "/publish";
  try {
    let data;
    try {
      data = await hubApi("POST", path, { note });
    } catch (err) {
      const admin = window.__hubUser && window.__hubUser.role === "admin";
      if (err.status === 409 && admin && window.confirm(err.message + "\n仍然发布？")) {
        data = await hubApi("POST", path, { note, force: true });
      } else {
        throw err;
      }
    }
    if (data && data.app) hubApplyApp(data.app);
    window.__hubPublishNote = "";
    close();
    toast("已发布 v" + ((data && data.version && data.version.versionNo) || ""));
  } catch (err) {
    toast(hubSafe(err.message || "发布失败"));
  }
};

async function hubReadSse(response, onEvent) {
  const reader = response.body && response.body.getReader();
  if (!reader) return;
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const step = await reader.read();
    if (step.done) break;
    buffer += decoder.decode(step.value, { stream: true });
    const parts = buffer.split("\n\n");
    buffer = parts.pop() || "";
    parts.forEach((part) => {
      const line = part.split("\n").find((item) => item.startsWith("data:"));
      if (!line) return;
      const raw = line.slice(5).trim();
      if (!raw || raw === "[DONE]") return;
      try { onEvent(JSON.parse(raw)); } catch { /* 忽略半截事件 */ }
    });
  }
}

window.__hubLoadChats = async (appId) => {
  const res = await hubTry("/apps/" + encodeURIComponent(appId) + "/conversations");
  if (!res.ok) return [];
  return (res.data || []).map((item) => item.title || "未命名对话");
};

window.__hubAsk = async (app, text, ui) => {
  const question = String(text || "").trim();
  if (!question) return;
  const localId = Date.now();
  ui.setMessages((list) => list.concat([
    { id: localId - 1, role: "user", content: question },
    { id: localId, role: "bot", content: "", steps: [], citations: [], done: false },
  ]));
  ui.setDraft("");
  ui.setBusy(true);
  window.__hubConv = window.__hubConv || {};
  window.__hubConvGen = window.__hubConvGen || {};
  const gen = window.__hubChatGen && window.__hubChatGen[app.id];
  const paint = (patch) => {
    ui.setMessages((list) => list.map((msg) => (msg.id === localId ? { ...msg, ...patch } : msg)));
  };
  try {
    if (window.__hubConvGen[app.id] !== gen || !window.__hubConv[app.id]) {
      const created = await hubApi("POST", "/apps/" + encodeURIComponent(app.id) + "/conversations");
      window.__hubConv[app.id] = created.id;
      window.__hubConvGen[app.id] = gen;
    }
    const res = await fetch("/api/conversations/" + encodeURIComponent(window.__hubConv[app.id]) + "/messages", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: question, fields: (window.__hubStartAnswers && window.__hubStartAnswers[app.id]) || {} }),
    });
    if (!res.ok) {
      let message = "发送失败";
      try { message = hubDetail(await res.json()); } catch { /* 保持上面的说明 */ }
      throw new Error(message);
    }
    let content = "";
    const steps = [];
    let citations = [];
    let serverId = "";
    await hubReadSse(res, (event) => {
      if (event.type === "token" && event.text) content += event.text;
      if (event.type === "step") steps.push({ name: event.name || "处理", ms: event.durationMs || 0 });
      if (event.type === "citations" && Array.isArray(event.items)) {
        citations = event.items.map((item) => ({
          file: item.documentName || "资料",
          title: item.location || item.documentName || "引用",
          content: item.content || "",
          score: item.rerankScore != null ? item.rerankScore : (item.semanticScore != null ? item.semanticScore : ""),
        }));
      }
      if (event.type === "error") content = content || hubSafe(event.message);
      if (event.messageId) serverId = event.messageId;
      const paused = event.type === "input_required" || event.type === "paused" || event.type === "confirm_required";
      if (paused && !content) content = "这一步要停下来填表或确认，当前对话页还填不了，请到编排里调试。";
      paint({ content, steps, citations, serverId, done: event.type === "done" || event.type === "error" || paused });
    });
    paint({ content: content || "（没有返回文字）", steps, citations, serverId, done: true });
  } catch (err) {
    paint({ content: hubSafe(err.message) || "发送失败", done: true });
  } finally {
    ui.setBusy(false);
  }
};

window.__hubFeedback = async (message, value, toast) => {
  if (!message || !message.serverId) {
    toast("这句还不能评价");
    return;
  }
  try {
    await hubApi("POST", "/messages/" + encodeURIComponent(message.serverId) + "/feedback", { value });
    toast(value === "down" ? "已记下这条不满意的回答" : "已记下");
  } catch (err) {
    toast(err.message || "没有记下");
  }
};

window.__hubRetrieve = async (kbId, query, opts, done) => {
  const text = String(query || "").trim();
  if (!kbId || !text) {
    window.__hubHits = [{ chunk: "err", title: "", content: kbId ? "请输入问题" : "没有找到这个知识库", file: "检索没有完成", scores: {} }];
    done();
    return;
  }
  try {
    const data = await hubApi("POST", "/knowledge-bases/" + encodeURIComponent(kbId) + "/retrieve", {
      query: text,
      retrievalMode: opts.mode === "fulltext" ? "keyword" : opts.mode,
      retrievalCount: Math.max(1, Math.min(20, Math.round((Number(opts.topK) || 3000) / 500))),
      scoreThreshold: opts.score,
      rerankEnabled: !!opts.rerank,
    });
    window.__hubRetrieveMs = data.durationMs;
    window.__hubHits = (data.items || []).map((hit) => ({
      chunk: hit.chunkId,
      title: hit.location || "",
      content: hit.content || "",
      file: hit.documentName || "—",
      scores: Object.fromEntries([
        hit.semanticScore != null ? ["语义", hit.semanticScore] : null,
        hit.rrfScore != null ? ["RRF", hit.rrfScore] : null,
        hit.rerankScore != null ? ["Rerank", hit.rerankScore] : null,
      ].filter(Boolean)),
    }));
    const history = window.__hubRetrieveHistory || [];
    if (history.indexOf(text) < 0) history.unshift(text);
    window.__hubRetrieveHistory = history.slice(0, 8);
  } catch (err) {
    window.__hubHits = [{ chunk: "err", title: "", content: hubSafe(err.message), file: "检索没有完成", scores: {} }];
    window.__hubRetrieveMs = 0;
  }
  done();
};

function hubKeyRow(item) {
  const quota = item.dailyTokenQuota ? hubCount(item.dailyTokenQuota) + "/天" : "不限";
  return {
    id: item.id,
    name: item.name || "未命名",
    masked: item.masked || "—",
    quota,
    used: item.lastUsedAt ? hubShort(item.lastUsedAt) : "还没有",
    writeTools: item.writeTools === "confirm" ? "confirm" : "off",
  };
}

async function hubLoadChannels(appId) {
  const [links, keys] = await Promise.all([
    hubTry("/apps/" + encodeURIComponent(appId) + "/share-links"),
    hubTry("/apps/" + encodeURIComponent(appId) + "/api-keys"),
  ]);
  const active = links.ok && (links.data.items || []).find((item) => item.status === "active" && item.token);
  window.__hubShare = window.__hubShare || {};
  window.__hubShareId = window.__hubShareId || {};
  window.__hubShareInfo = window.__hubShareInfo || {};
  window.__hubWriteTools = window.__hubWriteTools || {};
  window.__hubShare[appId] = active ? (location.origin + "/s/" + active.token) : "";
  window.__hubShareId[appId] = active ? active.id : "";
  window.__hubShareInfo[appId] = active || null;
  if (active) window.__hubWriteTools[appId] = active.writeTools === "confirm" ? "confirm" : "off";
  else if (!window.__hubWriteTools[appId]) window.__hubWriteTools[appId] = "off";
  window.__hubKeys[appId] = keys.ok ? (keys.data.items || []).map(hubKeyRow) : [];
}

window.__hubCopyShare = async (app, toast) => {
  try {
    let url = window.__hubShare && window.__hubShare[app.id];
    if (!url) {
      const created = await hubApi("POST", "/apps/" + encodeURIComponent(app.id) + "/share-links", {
        name: "分享",
        expiresInDays: 7,
        writeTools: (window.__hubWriteTools && window.__hubWriteTools[app.id]) || "off",
      });
      url = location.origin + "/s/" + created.token;
      window.__hubShare[app.id] = url;
      toast("已生成链接");
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(url);
      toast("已复制链接");
    } else {
      toast("链接已放在输入框里");
    }
    await hubLoadChannels(app.id);
  } catch (err) {
    toast(err.message || "没有生成链接");
  }
  if (window.__hubRender) window.__hubRender();
};

let hubKeyOnce = null;

window.__hubCreateKey = async (app, toast) => {
  const name = window.prompt("密钥名称", "调用方");
  if (!name || !name.trim()) return;
  try {
    const created = await hubApi("POST", "/apps/" + encodeURIComponent(app.id) + "/api-keys", {
      name: name.trim(),
      writeTools: "off",
    });
    hubKeyOnce = { id: created.key && created.key.id, secret: created.secret || "" };
    await hubLoadChannels(app.id);
    toast("密钥已创建，明文只在表格里显示这一次");
    if (window.__hubRender) window.__hubRender();
  } catch (err) {
    toast(err.message || "没有创建");
  }
};

window.__hubKeyCell = (row) => (hubKeyOnce && hubKeyOnce.id === row.id && hubKeyOnce.secret ? hubKeyOnce.secret : row.masked);

function hubReloadMembers() {
  return hubTry("/users").then((res) => {
    if (!res.ok) return;
    hubFill(vE, res.data.map((item) => ({
      id: item.id,
      name: item.name || "—",
      dept: item.deptName || "未分配",
      deptId: item.deptId || "",
      role: HUB_ROLE[item.role] || "—",
      last: item.lastActiveAt ? hubShort(item.lastActiveAt) : "还没有",
    })));
  });
}

function hubEsc(text) {
  return String(text == null ? "" : text)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

window.__hubInvite = async (toast) => {
  const old = document.querySelector(".hub-mask");
  if (old) old.remove();
  let depts = window.__hubDepts || [];
  const loaded = await hubTry("/departments");
  if (loaded.ok) {
    depts = loaded.data || [];
    window.__hubDepts = depts;
  }
  const deptOptions = '<option value="">未分配</option>' + depts.map((item) => (
    '<option value="' + hubEsc(item.id) + '">' + hubEsc(item.name) + "</option>"
  )).join("");
  const mask = document.createElement("div");
  mask.className = "hub-mask";
  mask.innerHTML = '<form class="card login-card">'
    + '<h2 style="font-size:18px;margin:0 0 12px">邀请成员</h2>'
    + '<div class="faint">姓名</div><input class="input" aria-label="姓名" name="name" style="width:100%;margin:6px 0 12px">'
    + '<div class="faint">账号</div><input class="input" aria-label="登录账号" name="account" autocomplete="off" style="width:100%;margin:6px 0 12px">'
    + '<div class="faint">初始密码</div><input class="input" aria-label="初始密码" name="password" type="password" autocomplete="new-password" style="width:100%;margin:6px 0 12px">'
    + '<div class="faint">部门</div><select class="select" aria-label="部门" name="dept" style="width:100%;margin:6px 0 12px">' + deptOptions + "</select>"
    + '<div class="faint">角色</div><select class="select" aria-label="角色" name="role" style="width:100%;margin:6px 0 12px">'
    + '<option value="user">业务使用者</option><option value="developer">应用开发者</option>'
    + '<option value="manager">知识库管理员</option><option value="admin">平台管理员</option></select>'
    + '<label class="row" style="gap:8px;margin-bottom:8px"><input type="checkbox" name="handoff" aria-label="可以接人工单">可以接人工单</label>'
    + '<label class="row" style="gap:8px"><input type="checkbox" name="must" checked aria-label="首次登录需改密码">首次登录需改密码</label>'
    + '<p class="hub-invite-error" style="color:var(--red);min-height:18px;font-size:13px"></p>'
    + '<div class="hub-form-actions"><button type="button" class="btn" data-act="cancel">取消</button>'
    + '<button class="btn primary" type="submit">邀请</button></div></form>';
  document.body.appendChild(mask);
  const form = mask.querySelector("form");
  const error = mask.querySelector(".hub-invite-error");
  mask.querySelector("[data-act=cancel]").onclick = () => mask.remove();
  form.onsubmit = async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const password = String(data.get("password") || "");
    error.textContent = "";
    try {
      const deptId = String(data.get("dept") || "").trim();
      await hubApi("POST", "/users", {
        account: String(data.get("account") || "").trim(),
        name: String(data.get("name") || "").trim(),
        password,
        role: String(data.get("role") || "user"),
        deptId: deptId || null,
        handoffStaff: !!form.handoff.checked,
        mustChangePassword: !!form.must.checked,
      });
      form.password.value = "";
      await hubReloadMembers();
      mask.remove();
      toast("已邀请「" + String(data.get("name") || "").trim() + "」");
      if (window.__hubRender) window.__hubRender();
    } catch (err) {
      error.textContent = err.message || "没有邀请成功";
    }
  };
};

window.__hubExportAudit = async (toast) => {
  try {
    const res = await fetch("/api/audit-logs/export", { credentials: "same-origin" });
    if (!res.ok) throw new Error("导出失败");
    const url = URL.createObjectURL(await res.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = "audit-logs.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    const audit = await hubTry("/audit-logs?limit=50");
    if (audit.ok) {
      window.__hubAuditRows = audit.data.map((item) => [hubShort(item.createdAt), item.userName || "—", item.action || "—", item.targetName || "—"]);
    }
    window.__hubSettingsTab = "audit";
    toast("已导出表格");
    if (window.__hubRender) window.__hubRender();
  } catch (err) {
    toast(err.message || "导出失败");
  }
};

window.__hubDefaultModel = async (model, toast) => {
  if (!model || model.type !== "对话") {
    toast("只有对话模型可以设为默认");
    return;
  }
  try {
    await hubApi("POST", "/models/" + encodeURIComponent(model.id) + "/default");
    const [modelsRes, providersRes] = await Promise.all([hubTry("/models"), hubTry("/providers")]);
    const providers = {};
    if (providersRes.ok) providersRes.data.forEach((item) => { providers[item.id] = item; });
    if (modelsRes.ok) hubFill(Kr, modelsRes.data.map((item) => hubToModel(item, providers)));
    window.__hubToolsTab = "models";
    toast("已把「" + model.name + "」设为默认对话模型");
    if (window.__hubRender) window.__hubRender();
  } catch (err) {
    toast(err.message || "没有设成");
  }
};

function hubEvalView({ app }) {
  const toast = Je();
  const [cases, setCases] = k.useState([]);
  const [latest, setLatest] = k.useState(null);
  const [passed, setPassed] = k.useState({});
  const [gate, setGate] = k.useState({ enabled: false, minPassRate: 80 });
  const [open, setOpen] = k.useState(false);
  const [name, setName] = k.useState("");
  const [input, setInput] = k.useState("");
  const [expected, setExpected] = k.useState("");
  const [busy, setBusy] = k.useState(false);
  const load = async () => {
    const [caseRes, runRes, gateRes] = await Promise.all([
      hubTry("/apps/" + encodeURIComponent(app.id) + "/eval-cases"),
      hubTry("/apps/" + encodeURIComponent(app.id) + "/eval-runs"),
      hubTry("/apps/" + encodeURIComponent(app.id) + "/eval-settings"),
    ]);
    if (caseRes.ok) setCases(caseRes.data.items || []);
    if (runRes.ok) setLatest((runRes.data.items || [])[0] || null);
    if (gateRes.ok) setGate(gateRes.data);
  };
  k.useEffect(() => { load(); }, [app.id]);
  const saveGate = async (next) => {
    setGate(next);
    try {
      const saved = await hubApi("PUT", "/apps/" + encodeURIComponent(app.id) + "/eval-settings", next);
      setGate(saved);
    } catch (err) {
      toast(err.message || "没有保存达标线");
    }
  };
  const addCase = async () => {
    if (!input.trim()) {
      toast("请填写问题");
      return;
    }
    try {
      await hubApi("POST", "/apps/" + encodeURIComponent(app.id) + "/eval-cases", {
        name: name.trim(),
        input: input.trim(),
        expected: expected.trim(),
      });
      setOpen(false);
      setName("");
      setInput("");
      setExpected("");
      await load();
      toast("已添加用例");
    } catch (err) {
      toast(err.message || "没有添加");
    }
  };
  const importCsv = async (file) => {
    const lower = file.name.toLowerCase();
    if (lower.endsWith(".xls") || lower.endsWith(".xlsx")) {
      toast("请先在表格软件里另存为 CSV，再上传");
      return;
    }
    try {
      const csv = await file.text();
      const result = await hubApi("POST", "/apps/" + encodeURIComponent(app.id) + "/eval-cases/import", { csv });
      await load();
      toast("已导入 " + (result.created || 0) + " 题" + (result.errors && result.errors.length ? "，有几行没放进去" : ""));
    } catch (err) {
      toast(err.message || "导入失败");
    }
  };
  const run = async () => {
    setBusy(true);
    toast("评测已开始");
    try {
      const started = await hubApi("POST", "/apps/" + encodeURIComponent(app.id) + "/eval-runs", { versionNo: 0, judge: "off" });
      let report = null;
      for (let i = 0; i < 20; i += 1) {
        const res = await hubTry("/eval-runs/" + encodeURIComponent(started.id));
        if (res.ok && res.data.run && (res.data.run.status === "done" || res.data.run.status === "failed")) {
          report = res.data;
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
      if (report) {
        setLatest(report.run);
        const map = {};
        (report.results || []).forEach((item) => { map[item.caseId] = item.passed; });
        setPassed(map);
        toast(report.run.status === "failed" ? (report.run.error || "评测没有跑完") : "通过 " + report.run.passed + "/" + report.run.total);
      } else {
        toast("评测还在跑，过一会再看");
      }
    } catch (err) {
      toast(err.message || "没有跑起来");
    } finally {
      setBusy(false);
    }
  };
  const rate = latest && latest.passRate != null ? latest.passRate + "%" : "—";
  const avg = latest && latest.avgMs ? (latest.avgMs / 1000).toFixed(1) + "s" : "—";
  return n.jsxs("div", { className: "page", children: [
    n.jsxs("div", { className: "page-head", children: [
      n.jsxs("div", { className: "grow", children: [
        n.jsx("h1", { style: { fontSize: 18 }, children: "评测" }),
        n.jsx("p", { children: "发布前可以跑一遍。题目来自这里，也可以上传表格。" }),
        n.jsxs("div", { className: "row", style: { marginTop: 8, gap: 8 }, children: [
          n.jsx(Pe, { on: !!gate.enabled, onChange: (on) => saveGate({ ...gate, enabled: on }), label: "没达标就不能发布" }),
          n.jsx("span", { children: "没达标就不能发布" }),
          n.jsx("input", {
            className: "input sm",
            style: { width: 72 },
            "aria-label": "达标线",
            value: gate.minPassRate,
            disabled: !gate.enabled,
            onChange: (event) => setGate({ ...gate, minPassRate: Number(event.target.value) || 80 }),
            onBlur: () => saveGate(gate),
          }),
          n.jsx("span", { className: "faint", children: "%" }),
        ] }),
      ] }),
      n.jsxs("div", { className: "row", children: [
        n.jsxs("label", { className: "btn", children: [
          "上传表格",
          n.jsx("input", { type: "file", accept: ".csv,.txt,.tsv", hidden: true, onChange: (event) => { const file = event.target.files && event.target.files[0]; if (file) importCsv(file); event.target.value = ""; } }),
        ] }),
        n.jsxs("button", { className: "btn", onClick: () => setOpen(true), children: [n.jsx(ot, { size: 15 }), "新增用例"] }),
        n.jsxs("button", { className: "btn primary", disabled: busy || !cases.length, onClick: run, children: [n.jsx(Zd, { size: 15 }), busy ? "正在评测…" : "运行评测"] }),
      ] }),
    ] }),
    open ? n.jsxs("div", { className: "card pad", style: { marginBottom: 16 }, children: [
      n.jsx(ae, { label: "名称", children: n.jsx("input", { className: "input", "aria-label": "用例名称", value: name, onChange: (event) => setName(event.target.value) }) }),
      n.jsx(ae, { label: "问题", required: true, children: n.jsx("textarea", { className: "textarea", "aria-label": "评测问题", value: input, onChange: (event) => setInput(event.target.value) }) }),
      n.jsx(ae, { label: "期望", children: n.jsx("input", { className: "input", "aria-label": "期望要点", value: expected, onChange: (event) => setExpected(event.target.value) }) }),
      n.jsxs("div", { className: "row", style: { justifyContent: "flex-end" }, children: [
        n.jsx("button", { className: "btn", onClick: () => setOpen(false), children: "取消" }),
        n.jsx("button", { className: "btn primary", onClick: addCase, children: "添加" }),
      ] }),
    ] }) : null,
    n.jsxs("div", { className: "grid c4", style: { marginBottom: 16 }, children: [
      n.jsxs("div", { className: "card stat", children: [n.jsx("div", { className: "label", children: "用例数" }), n.jsx("div", { className: "value", children: String(cases.length) })] }),
      n.jsxs("div", { className: "card stat", children: [n.jsx("div", { className: "label", children: "通过率" }), n.jsx("div", { className: "value", children: rate })] }),
      n.jsxs("div", { className: "card stat", children: [n.jsx("div", { className: "label", children: "平均耗时" }), n.jsx("div", { className: "value", children: avg })] }),
      n.jsxs("div", { className: "card stat", children: [n.jsx("div", { className: "label", children: "最近一次" }), n.jsx("div", { className: "value", children: latest ? (latest.passed + "/" + latest.total) : "—" })] }),
    ] }),
    n.jsxs("table", { className: "table", children: [
      n.jsx("thead", { children: n.jsxs("tr", { children: [n.jsx("th", { children: "用例" }), n.jsx("th", { children: "输入" }), n.jsx("th", { children: "期望" }), n.jsx("th", { children: "结果" })] }) }),
      n.jsx("tbody", { children: cases.length ? cases.map((item) => n.jsxs("tr", { children: [
        n.jsx("td", { children: item.name }),
        n.jsx("td", { className: "muted", children: item.input }),
        n.jsx("td", { className: "faint", children: item.expected || "—" }),
        n.jsx("td", { children: passed[item.id] == null ? "—" : passed[item.id] ? n.jsxs(le, { tone: "green", children: [n.jsx(fn, { size: 12 }), "通过"] }) : n.jsxs(le, { tone: "red", children: [n.jsx(rj, { size: 12 }), "未通过"] }) }),
      ] }, item.id)) : n.jsx("tr", { children: n.jsx("td", { colSpan: 4, className: "faint", children: "还没有评测题" }) }) }),
    ] }),
  ] });
}

function hubVersionView({ app }) {
  const toast = Je();
  const [items, setItems] = k.useState([]);
  const load = async () => {
    const res = await hubTry("/apps/" + encodeURIComponent(app.id) + "/versions");
    setItems(res.ok ? res.data || [] : []);
  };
  k.useEffect(() => { load(); }, [app.id, app.version, app.status]);
  const rollback = async (item) => {
    if (!window.confirm("回滚到 v" + item.versionNo + "？线上会换成这一版。")) return;
    try {
      const data = await hubApi("POST", "/apps/" + encodeURIComponent(app.id) + "/versions/" + item.versionNo + "/rollback");
      if (data.app) hubApplyApp(data.app);
      toast("已回滚到 v" + item.versionNo);
      await load();
      if (window.__hubRender) window.__hubRender();
    } catch (err) {
      toast(err.message || "没有回滚");
    }
  };
  const unpublish = async () => {
    if (!window.confirm("从工作台撤下？版本都还在。想再给大家用，需要重新发布。")) return;
    try {
      const updated = await hubApi("POST", "/apps/" + encodeURIComponent(app.id) + "/unpublish");
      hubApplyApp(updated);
      toast("已从工作台撤下");
      await load();
      if (window.__hubRender) window.__hubRender();
    } catch (err) {
      toast(err.message || "没有撤下");
    }
  };
  const compare = async (item) => {
    try {
      const diff = await hubApi("GET", "/apps/" + encodeURIComponent(app.id) + "/versions/" + item.versionNo + "/diff");
      const changes = diff.changes || [];
      toast(changes.length ? ("和上一版有 " + changes.length + " 处不同：" + (changes[0].label || "")) : "和上一版没有差异");
    } catch (err) {
      toast(err.message || "对比失败");
    }
  };
  return n.jsxs("div", { className: "page", style: { maxWidth: 900 }, children: [
    n.jsx("div", { className: "page-head", children: n.jsxs("div", { className: "grow", children: [
      n.jsx("h1", { style: { fontSize: 18 }, children: "版本" }),
      n.jsx("p", { children: "每次发布生成一个版本。线上这一版可以撤下，旧版本可以对比或回滚。" }),
    ] }) }),
    items.length ? null : n.jsx("div", { className: "empty", children: "尚未发布任何版本" }),
    n.jsx("div", { className: "col", children: items.map((item) => n.jsxs("div", { className: "list-row", children: [
      n.jsxs(le, { tone: item.isLive ? "green" : "", children: ["v", item.versionNo] }),
      n.jsxs("div", { className: "grow", children: [
        n.jsx("div", { children: item.note || "（没有说明）" }),
        n.jsxs("div", { className: "faint", children: [item.publishedBy || "—", " · ", hubShort(item.createdAt)] }),
      ] }),
      item.isLive && app.status === "published"
        ? n.jsx("button", { className: "btn sm", onClick: unpublish, children: "从工作台撤下" })
        : n.jsxs(n.Fragment, { children: [
          n.jsx("button", { className: "btn sm ghost", onClick: () => compare(item), children: "对比" }),
          app.status === "published" ? n.jsxs("button", { className: "btn sm", onClick: () => rollback(item), children: [n.jsx(ux, { size: 13 }), "回滚"] }) : null,
        ] }),
    ] }, item.versionNo)) }),
  ] });
}

function hubLogsView({ app }) {
  const toast = Je();
  const [rows, setRows] = k.useState([]);
  const [filter, setFilter] = k.useState("");
  const [open, setOpen] = k.useState(null);
  const load = async (next) => {
    const res = await hubTry("/apps/" + encodeURIComponent(app.id) + "/logs?range=30d" + (next ? "&filter=" + next : ""));
    const items = res.ok ? (res.data.items || []) : [];
    setRows(items.map((item) => ({
      id: item.id,
      question: item.question || "—",
      user: item.userName || "—",
      channel: item.channelLabel || "—",
      turns: item.turns || 0,
      tokens: item.tokens || 0,
      status: item.outcome === "handoff" ? "handoff" : item.outcome === "ok" ? "ok" : "miss",
      feedback: item.feedback === "up" ? "good" : item.feedback === "down" ? "bad" : "",
      time: hubShort(item.createdAt),
    })));
  };
  k.useEffect(() => { load(filter); }, [app.id, filter]);
  const addEval = async () => {
    if (!open) return;
    try {
      await hubApi("POST", "/logs/" + encodeURIComponent(open.id) + "/add-to-eval", { expected: "" });
      toast("已加入评测集");
    } catch (err) {
      toast(err.message || "没有加入");
    }
  };
  const filters = [["", "全部"], ["bad", "点踩"], ["handoff", "转人工"], ["nohit", "未命中知识"]];
  return n.jsxs("div", { className: "page", children: [
    n.jsx("div", { className: "page-head", children: n.jsxs("div", { className: "grow", children: [
      n.jsx("h1", { style: { fontSize: 18 }, children: "对话日志" }),
      n.jsx("p", { children: "这里是这个应用的真实对话。差评可以加入评测集。" }),
    ] }) }),
    n.jsx("div", { className: "row", style: { marginBottom: 12 }, children: n.jsx("div", { className: "seg", children: filters.map(([key, label]) => n.jsx("button", {
      className: filter === key ? "active" : "",
      onClick: () => setFilter(key),
      children: label,
    }, key)) }) }),
    n.jsxs("table", { className: "table", children: [
      n.jsx("thead", { children: n.jsxs("tr", { children: ["首个问题", "用户", "渠道", "轮次", "Tokens", "结果", "反馈", "时间"].map((title) => n.jsx("th", { children: title }, title)) }) }),
      n.jsx("tbody", { children: rows.length ? rows.map((row) => n.jsxs("tr", { className: "clickable", onClick: () => setOpen(row), children: [
        n.jsx("td", { className: "ellipsis", style: { maxWidth: 320 }, children: row.question }),
        n.jsx("td", { children: row.user }),
        n.jsx("td", { children: n.jsx(le, { children: row.channel }) }),
        n.jsx("td", { children: row.turns }),
        n.jsx("td", { className: "faint", children: Number(row.tokens).toLocaleString("zh-CN") }),
        n.jsx("td", { children: row.status === "ok" ? n.jsx(le, { tone: "green", children: "已解决" }) : row.status === "handoff" ? n.jsx(le, { tone: "orange", children: "转人工" }) : n.jsx(le, { tone: "red", children: "未命中" }) }),
        n.jsx("td", { children: row.feedback === "good" ? n.jsx(ef, { size: 15, color: "#12b76a" }) : row.feedback === "bad" ? n.jsx(px, { size: 15, color: "#f04438" }) : "—" }),
        n.jsx("td", { className: "faint", children: row.time }),
      ] }, row.id)) : n.jsx("tr", { children: n.jsx("td", { colSpan: 8, className: "faint", children: "还没有对话日志" }) }) }),
    ] }),
    n.jsx(tf, {
      open: !!open,
      title: "对话详情",
      onClose: () => setOpen(null),
      footer: n.jsx("button", { className: "btn", onClick: addEval, children: "加入评测集" }),
      children: open ? n.jsxs("div", { className: "col", style: { gap: 12 }, children: [
        n.jsxs("div", { className: "kv", children: [
          n.jsx("dt", { children: "用户" }), n.jsx("dd", { children: open.user }),
          n.jsx("dt", { children: "渠道" }), n.jsx("dd", { children: open.channel }),
        ] }),
        n.jsx("div", { className: "msg user", children: n.jsx("div", { className: "bubble", children: open.question }) }),
      ] }) : null,
    }),
  ] });
}

async function hubBoot() {
  if (window.__hubPreviewOnly && window.HubLlmPanel) {
    const box = document.getElementById("llm-preview");
    if (box) dv.createRoot(box).render(n.jsx(window.HubLlmPanel, { node: { id: "preview-llm", data: { title: "LLM", kind: "llm" } } }));
    return;
  }
  const guestMatch = (window.location.pathname || "").match(/^\/s\/([^/]+)\/?$/);
  if (guestMatch && window.hubGuestPage) {
    hubRenderNode(n.jsx(window.hubGuestPage, { token: decodeURIComponent(guestMatch[1]) }));
    return;
  }
  hubExtendTypes();
  hubRenderNode(n.jsx("div", { className: "login-wrap", children: "正在进入…" }));
  try {
    const session = await hubApi("GET", "/auth/session");
    if (session && session.user) await hubEnter(session.user);
    else hubRenderNode(n.jsx(hubLoginView, { onDone: hubEnter }));
  } catch {
    hubRenderNode(n.jsx(hubLoginView, { onDone: hubEnter, initialError: "暂时连不上服务" }));
  }
}

/* 老师页面上后补的入口：提问记录、去处理、铃铛、试这一步、运行记录、并行汇合提示、部门、密钥库、访客页。
   左侧不加菜单。直接问和清空数据不在这里。 */

const HUB_KIND = {
  start: "start", start_placeholder: "start", trigger_schedule: "start", trigger_webhook: "start", note: "note",
  end: "end", knowledge: "kb", llm: "llm", agent: "agent", form: "form", choice: "choice",
  loop: "loop", iteration: "iteration", text_join: "template", reply: "answer",
  doc_parse: "doc_parse", extract: "extract", classify: "classify", rewrite: "rewrite", branch: "ifelse",
  tool: "tool", subapp: "subapp", export: "export", handoff: "handoff",
  code: "code", http: "http", assigner: "var", aggregator: "aggregator", list_op: "list_op",
};
// 画布节点库里的 kind，对应流程里真正会保存的类型。没有对应的，只留在当次画布上。
const HUB_FLOW_KIND = {
  start: "start", answer: "reply", end: "end", llm: "llm", classify: "classify", extract: "extract", rewrite: "rewrite", agent: "agent",
  kb: "knowledge", doc_parse: "doc_parse", ifelse: "branch", iteration: "iteration", loop: "loop", var: "assigner",
  aggregator: "aggregator", list_op: "list_op", template: "text_join",
  code: "code", form: "form", choice: "choice", handoff: "handoff", http: "http", tool: "tool", subapp: "subapp", export: "export",
};
const HUB_DEBUG_INPUT_MAX = 4000;

function hubAdmin() {
  return !!(window.__hubUser && window.__hubUser.role === "admin");
}

function hubCloseMask() {
  const old = document.querySelector(".hub-mask");
  if (old) old.remove();
}

function hubMask(html) {
  hubCloseMask();
  const mask = document.createElement("div");
  mask.className = "hub-mask";
  mask.innerHTML = '<div class="card hub-panel" role="dialog">' + html + "</div>";
  mask.addEventListener("click", (event) => {
    if (event.target === mask) mask.remove();
  });
  document.body.appendChild(mask);
  const close = mask.querySelector("[data-act=close]");
  if (close) close.onclick = () => mask.remove();
  return mask;
}

function hubGo(link) {
  const text = String(link || "");
  if (text.indexOf("/handoffs") === 0) {
    location.hash = "#/insights";
    window.setTimeout(() => { if (window.__hubHandoff) window.__hubHandoff(); }, 200);
    return;
  }
  const app = text.match(/\/apps\/([^/?]+)/);
  if (app) location.hash = "#/apps/" + app[1];
}

function hubWriteWord(value) {
  return value === "confirm" ? "每次确认" : "不允许";
}

window.__hubShareMeta = (app) => {
  const info = window.__hubShareInfo && window.__hubShareInfo[app.id];
  if (!info) return "还没有链接。生成后默认 7 天有效，次数不限。";
  const exp = info.expiresAt ? ("有效期到 " + hubShort(info.expiresAt)) : "永久有效";
  const uses = info.maxUses ? ("最多 " + info.maxUses + " 次，已用 " + (info.uses || 0) + " 次") : "次数不限";
  return exp + " · " + uses;
};

window.__hubSetWrite = async (app, value, toast) => {
  const policy = value === "confirm" ? "confirm" : "off";
  window.__hubWriteTools = window.__hubWriteTools || {};
  window.__hubWriteTools[app.id] = policy;
  const linkId = window.__hubShareId && window.__hubShareId[app.id];
  if (!linkId) {
    if (window.__hubRender) window.__hubRender();
    return;
  }
  try {
    await hubApi("PATCH", "/apps/" + encodeURIComponent(app.id) + "/share-links/" + encodeURIComponent(linkId), { writeTools: policy });
    await hubLoadChannels(app.id);
    toast(policy === "confirm" ? "已改为每次都要访客自己点确认" : "已改为不允许访客改数据");
  } catch (err) {
    toast(err.message || "没有改成");
  }
  if (window.__hubRender) window.__hubRender();
};

window.__hubOpenShare = (app, toast) => {
  const url = window.__hubShare && window.__hubShare[app.id];
  if (!url) {
    toast("请先生成链接");
    return;
  }
  window.open(url, "_blank", "noopener");
};

window.__hubSetKeyWrite = async (app, row, value, toast) => {
  const policy = value === "confirm" ? "confirm" : "off";
  try {
    await hubApi("PATCH", "/apps/" + encodeURIComponent(app.id) + "/api-keys/" + encodeURIComponent(row.id), { writeTools: policy });
    await hubLoadChannels(app.id);
    toast("这把密钥已改为" + hubWriteWord(policy));
  } catch (err) {
    toast(err.message || "没有改成");
  }
  if (window.__hubRender) window.__hubRender();
};

window.__hubCreateKey = async (app, toast) => {
  const mask = hubMask(
    '<h2>新建密钥</h2>'
    + '<div class="faint">名称</div><input class="input" aria-label="密钥名称" name="name" style="width:100%;margin:6px 0 12px">'
    + '<div class="faint">能不能改数据</div><select class="select" aria-label="能不能改数据" name="write" style="width:100%;margin:6px 0 12px">'
    + '<option value="off" selected>不允许</option><option value="confirm">每次确认</option></select>'
    + '<p class="faint">默认不允许。对方传来的系统提示不会改这个应用自己的提示词。</p>'
    + '<p class="hub-invite-error"></p>'
    + '<div class="hub-form-actions"><button type="button" class="btn" data-act="close">取消</button>'
    + '<button type="button" class="btn primary" data-act="ok">创建</button></div>'
  );
  const error = mask.querySelector(".hub-invite-error");
  mask.querySelector("[data-act=ok]").onclick = async () => {
    const name = mask.querySelector("[name=name]").value.trim();
    const writeTools = mask.querySelector("[name=write]").value === "confirm" ? "confirm" : "off";
    error.textContent = "";
    if (!name) {
      error.textContent = "请填写名称";
      return;
    }
    try {
      const created = await hubApi("POST", "/apps/" + encodeURIComponent(app.id) + "/api-keys", { name, writeTools });
      hubKeyOnce = { id: created.key && created.key.id, secret: created.secret || "" };
      await hubLoadChannels(app.id);
      mask.remove();
      toast("密钥已创建，明文只在表格里显示这一次");
      if (window.__hubRender) window.__hubRender();
    } catch (err) {
      error.textContent = err.message || "没有创建";
    }
  };
};

window.__hubQueries = async () => {
  if (!hubAdmin()) return;
  const kbs = (typeof Oa !== "undefined" ? Oa : []).map((item) => (
    '<option value="' + hubEsc(item.id) + '">' + hubEsc(item.name) + "</option>"
  )).join("");
  const mask = hubMask(
    '<div class="row"><h2 class="grow">提问记录</h2><button type="button" class="btn" data-act="close">返回看板</button></div>'
    + '<p class="faint">全站提问明细，只给管理员看。不会把这些行发给模型。</p>'
    + '<div class="row" style="gap:8px;margin:8px 0 12px;flex-wrap:wrap">'
    + '<input class="input sm" type="date" aria-label="从哪天"><input class="input sm" type="date" aria-label="到哪天">'
    + '<select class="select sm" aria-label="知识库"><option value="">全部知识库</option>' + kbs + "</select>"
    + '<button type="button" class="btn sm" data-act="find">查看</button></div>'
    + '<div class="hub-scroll" data-act="body">正在读取…</div>'
  );
  const paint = (rows) => {
    const body = mask.querySelector("[data-act=body]");
    if (!rows.length) {
      body.innerHTML = '<p class="faint">这段时间没有提问记录</p>';
      return;
    }
    body.innerHTML = '<table class="table"><thead><tr><th>哪天</th><th>知识库</th><th>问了什么</th><th>用了多少字</th><th>花了多久</th></tr></thead><tbody>'
      + rows.map((row) => {
        const words = (Number(row.promptTokens) || 0) + (Number(row.completionTokens) || 0);
        return "<tr><td>" + hubEsc(hubShort(row.createdAt)) + "</td><td>" + hubEsc(row.knowledgeBaseNames || "—")
          + "</td><td>" + hubEsc(row.query || "—") + "</td><td>" + words + "</td><td>" + (row.durationMs || 0) + " ms</td></tr>";
      }).join("") + "</tbody></table>";
  };
  const load = async () => {
    const dates = mask.querySelectorAll('input[type="date"]');
    const kb = mask.querySelector("select").value;
    const params = [];
    if (dates[0].value) params.push("from=" + encodeURIComponent(dates[0].value));
    if (dates[1].value) params.push("to=" + encodeURIComponent(dates[1].value));
    if (kb) params.push("knowledgeBaseId=" + encodeURIComponent(kb));
    const res = await hubTry("/logs/queries" + (params.length ? "?" + params.join("&") : ""));
    if (!res.ok) {
      mask.querySelector("[data-act=body]").innerHTML = '<p class="hub-invite-error">' + hubEsc(hubDetail(res.data)) + "</p>";
      return;
    }
    paint(res.data || []);
  };
  mask.querySelector("[data-act=find]").onclick = load;
  load();
};

window.__hubHandoff = async () => {
  const views = [["pending", "待接单"], ["mine", "我在处理"], ["claimed", "处理中"], ["closed", "已结案"]];
  const mask = hubMask(
    '<div class="row"><h2 class="grow">去处理</h2><button type="button" class="btn" data-act="close">返回看板</button></div>'
    + '<div class="seg" data-act="tabs" style="margin:8px 0 12px"></div>'
    + '<div class="hub-split"><div data-act="list"></div><div data-act="detail" class="faint">选一条来接单、回复或结案。回复最多 2000 字。</div></div>'
  );
  let view = "pending";
  let current = null;
  const tabs = mask.querySelector("[data-act=tabs]");
  tabs.innerHTML = views.map(([key, label]) => (
    '<button type="button" data-view="' + key + '">' + label + "</button>"
  )).join("");
  const markTabs = () => {
    tabs.querySelectorAll("button").forEach((button) => {
      button.className = button.getAttribute("data-view") === view ? "active" : "";
    });
  };
  const showError = (err) => {
    mask.querySelector("[data-act=list]").innerHTML = '<p class="hub-invite-error">' + hubEsc(err.message || "没有打开") + "</p>";
  };
  const loadList = async () => {
    markTabs();
    try {
      const data = await hubApi("GET", "/handoffs?view=" + view);
      const items = data.items || [];
      const list = mask.querySelector("[data-act=list]");
      if (!items.length) {
        list.innerHTML = '<p class="faint">这里空的</p>';
        return;
      }
      list.innerHTML = items.map((item) => (
        '<button type="button" class="list-row hub-pick" data-id="' + hubEsc(item.id) + '"><div class="grow"><strong>'
        + hubEsc(item.userName || "访客") + "</strong> · " + hubEsc(item.appName || "")
        + '<div class="faint">' + hubEsc(item.reason || item.summary || "转人工") + "</div></div></button>"
      )).join("");
      list.querySelectorAll("[data-id]").forEach((button) => {
        button.onclick = () => openOne(button.getAttribute("data-id"));
      });
    } catch (err) {
      showError(err);
    }
  };
  const openOne = async (id) => {
    current = id;
    const box = mask.querySelector("[data-act=detail]");
    try {
      const data = await hubApi("GET", "/handoffs/" + encodeURIComponent(id));
      const messages = (data.messages || []).map((item) => (
        '<div class="msg ' + (item.role === "user" ? "user" : "") + '"><div class="bubble">' + hubEsc(item.content || "") + "</div></div>"
      )).join("");
      const actions = [];
      if (data.status === "pending") actions.push('<button type="button" class="btn sm primary" data-do="claim">接单</button>');
      if (data.canTakeover) actions.push('<button type="button" class="btn sm" data-do="take">接过来</button>');
      if (data.status === "claimed" && data.canHandle) {
        actions.push('<button type="button" class="btn sm" data-do="release">放回待接单</button>');
      }
      box.innerHTML = '<div class="hub-scroll">' + (messages || '<p class="faint">还没有对话</p>') + "</div>"
        + (data.canHandle ? '<textarea class="textarea" aria-label="回复" placeholder="回复，最多 2000 字" style="min-height:72px;margin-top:8px"></textarea>'
          + '<div class="row" style="margin-top:8px"><button type="button" class="btn sm primary" data-do="reply">回复</button>'
          + '<input class="input sm" aria-label="结案备注" placeholder="结案备注，可空"><button type="button" class="btn sm" data-do="close">结案</button></div>' : "")
        + '<div class="row" style="margin-top:8px">' + actions.join("") + "</div>"
        + '<p class="hub-invite-error" data-act="err"></p>';
      const fail = (err) => { box.querySelector("[data-act=err]").textContent = err.message || "没有完成"; };
      const claim = box.querySelector("[data-do=claim]");
      if (claim) claim.onclick = async () => {
        try { await hubApi("POST", "/handoffs/" + encodeURIComponent(id) + "/claim", {}); await loadList(); await openOne(id); } catch (err) { fail(err); }
      };
      const take = box.querySelector("[data-do=take]");
      if (take) take.onclick = async () => {
        try { await hubApi("POST", "/handoffs/" + encodeURIComponent(id) + "/claim", { takeover: true }); await loadList(); await openOne(id); } catch (err) { fail(err); }
      };
      const release = box.querySelector("[data-do=release]");
      if (release) release.onclick = async () => {
        try { await hubApi("POST", "/handoffs/" + encodeURIComponent(id) + "/release", {}); await loadList(); await openOne(id); } catch (err) { fail(err); }
      };
      const reply = box.querySelector("[data-do=reply]");
      if (reply) reply.onclick = async () => {
        const content = box.querySelector("textarea").value;
        if (content.trim().length > 2000) {
          fail({ message: "回复不要超过 2000 个字" });
          return;
        }
        try { await hubApi("POST", "/handoffs/" + encodeURIComponent(id) + "/reply", { content }); await openOne(id); } catch (err) { fail(err); }
      };
      const done = box.querySelector("[data-do=close]");
      if (done) done.onclick = async () => {
        const note = box.querySelector('[aria-label="结案备注"]').value;
        try { await hubApi("POST", "/handoffs/" + encodeURIComponent(id) + "/close", { note }); await loadList(); box.innerHTML = '<p class="faint">已结案</p>'; } catch (err) { fail(err); }
      };
    } catch (err) {
      box.innerHTML = '<p class="hub-invite-error">' + hubEsc(err.message || "没有打开") + "</p>";
    }
  };
  tabs.querySelectorAll("button").forEach((button) => {
    button.onclick = () => { view = button.getAttribute("data-view"); loadList(); };
  });
  loadList();
};

function HubBell() {
  const [open, setOpen] = k.useState(false);
  const [items, setItems] = k.useState([]);
  const [unread, setUnread] = k.useState(0);
  const load = async () => {
    const res = await hubTry("/notifications");
    if (!res.ok) return;
    setItems(res.data.items || []);
    setUnread(Number(res.data.unread) || 0);
  };
  k.useEffect(() => {
    load();
    const timer = window.setInterval(load, 20000);
    return () => window.clearInterval(timer);
  }, []);
  const readOne = async (item) => {
    try { await hubApi("POST", "/notifications/read", { id: item.id }); } catch { /* 标不了也先过去 */ }
    setOpen(false);
    hubGo(item.link);
    load();
  };
  const count = unread > 99 ? "99+" : String(unread);
  /* 图上铃铛是左下角头像正上方的小圆钮，不是侧栏里多出来的一项菜单。 */
  return n.jsxs("div", { className: "hub-bell-wrap", children: [
    n.jsxs("button", {
      type: "button",
      className: "hub-bell",
      title: "铃铛",
      "aria-label": unread ? ("铃铛，" + unread + " 条未读") : "铃铛",
      onClick: () => { setOpen((value) => !value); load(); },
      children: [
        n.jsxs("svg", {
          viewBox: "0 0 24 24", width: 18, height: 18, fill: "none", stroke: "currentColor",
          strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true",
          children: [
            n.jsx("path", { d: "M10.268 21a2 2 0 0 0 3.464 0" }),
            n.jsx("path", { d: "M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" }),
          ],
        }),
        unread ? n.jsx("span", { className: "hub-bell-count", children: count }) : null,
      ],
    }),
    open ? n.jsxs("div", { className: "hub-bell-pop", role: "dialog", "aria-label": "通知", children: [
      n.jsxs("div", { className: "row", children: [
        n.jsx("strong", { className: "grow", children: "通知" }),
        n.jsx("button", { type: "button", className: "btn sm ghost", onClick: async () => { try { await hubApi("POST", "/notifications/read", {}); } catch { /* 忽略 */ } load(); }, children: "全部已读" }),
      ] }),
      items.length ? items.map((item) => n.jsxs("button", {
        type: "button",
        className: "hub-note" + (item.read ? "" : " unread"),
        onClick: () => readOne(item),
        children: [n.jsx("strong", { children: item.title }), n.jsx("div", { className: "faint", children: item.body || hubShort(item.createdAt) })],
      }, item.id)) : n.jsx("p", { className: "faint", children: "还没有通知" }),
    ] }) : null,
  ] });
}
window.HubBell = HubBell;

window.__hubNodeHint = (node) => {
  const kind = node && node.data && node.data.kind;
  if (kind === "code") {
    const code = (node.data && node.data.code) || "";
    return n.jsxs("div", { style: { padding: "8px 12px 0" }, children: [
      n.jsx("p", { className: "faint", style: { fontSize: 12, margin: "0 0 8px" }, children: "这段代码会原样执行。输入来自前面的节点，main 返回的字典交给后面的节点。" }),
      n.jsx("pre", { style: { margin: 0, maxHeight: 320, overflow: "auto", fontSize: 12, lineHeight: 1.55, whiteSpace: "pre-wrap", background: "var(--bg-soft)", borderRadius: 8, padding: 10 }, children: code || "还没写代码" }),
    ] });
  }
  return null;
};

// 画布上的出口和后台不一样：普通节点只有一个没名字的出口；判断、循环、分类才有 b0、b1。
// 后台用 out、else、body、done。直接照搬，线会找不到出口，画布上就是一排孤立的方块。
function hubOutletIds(node) {
  const config = node.config || {};
  if (node.type === "branch") return (config.conditions || []).map((item) => item.id).concat(["else"]);
  if (node.type === "loop") return ["body", "done"];
  if (node.type === "iteration") return ["body", "done"];
  if (node.type === "choice") return (config.options || []).map((item) => item.id);
  if (node.type === "classify") return (config.categories || []).map((item) => item.id);
  return null;
}

function hubOutletLabels(node) {
  const config = node.config || {};
  if (node.type === "branch") return (config.conditions || []).map((item) => item.label || "条件").concat(["否则"]);
  if (node.type === "loop") return ["循环体", "完成后"];
  if (node.type === "iteration") return ["迭代体", "完成后"];
  if (node.type === "choice") return (config.options || []).map((item) => item.label || "选项");
  if (node.type === "classify") return (config.categories || []).map((item) => item.label || "分类");
  return null;
}

function hubCanvasHandle(node, sourceHandle) {
  const ids = node ? hubOutletIds(node) : null;
  if (!ids) return "";
  const index = ids.indexOf(sourceHandle);
  return index >= 0 ? "b" + index : "";
}

function hubLlmLine(config) {
  config = config || {};
  if (config.modelSource === "variable") return config.modelVariable ? ("变量 · " + config.modelVariable) : "";
  const found = (window.__hubModels || []).find((item) => item.id === config.modelConfigId);
  return found ? found.displayName : "";
}

async function hubModels() {
  if (window.__hubModels && window.__hubModels.length) return window.__hubModels;
  if (typeof hubTry !== "function") return [];
  const res = await hubTry("/models");
  if (res.ok && Array.isArray(res.data)) window.__hubModels = res.data.filter((item) => item.capability === "llm");
  return window.__hubModels || [];
}

window.__hubLoadCanvas = async (appId) => {
  await hubModels();
  const res = await hubTry("/apps/" + encodeURIComponent(appId) + "/draft");
  const flow = res.ok && res.data && res.data.draft && res.data.draft.flow;
  if (!flow || !Array.isArray(flow.nodes) || !flow.nodes.length) return null;
  window.__hubDraftFlow = window.__hubDraftFlow || {};
  window.__hubDraftFlow[appId] = flow;
  const byId = {};
  flow.nodes.forEach((node) => { byId[node.id] = node; });
  const nodes = flow.nodes.map((node) => {
    const kind = HUB_KIND[node.type] || "llm";
    if (typeof hl === "undefined" || !hl[kind]) return null;
    const config = node.config || {};
    const lines = [];
    let entry = "";
    if (node.type === "start") {
      entry = "user";
      (config.fields || []).forEach((field) => lines.push((field.label || field.key) + (field.required ? " · 必填" : "")));
    } else if (node.type === "trigger_schedule") {
      entry = "schedule";
      lines.push(hubScheduleLine(config));
    } else if (node.type === "trigger_webhook") {
      entry = "webhook";
      const tk = String(config.token || "");
      lines.push(tk ? ((config.method || "POST") + " /api/hooks/" + (tk.length > 8 ? tk.slice(0, 4) + "…" + tk.slice(-4) : "***")) : "发布后生成地址");
    } else if (node.type === "start_placeholder") {
      entry = "placeholder";
      lines.push("请选择开始方式");
    } else if (node.type === "note") {
      lines.push(config.text || "便签");
    } else if (node.type === "code") {
      lines.push("代码");
      String(config.code || "").split("\n").slice(0, 6).forEach((line) => lines.push(line || " "));
    } else if (node.type === "llm") {
      lines.push(hubLlmLine(config));
    } else if (node.type === "agent") {
      lines.push(hubLlmLine(config) || "Agent");
      if ((config.toolIds || []).length) lines.push("工具 " + config.toolIds.length + " 个");
    } else if (node.type === "reply") {
      lines.push(String(config.content || "").trim().slice(0, 48) || "指定回复");
    } else if (node.type === "knowledge") {
      lines.push((config.knowledgeBaseIds || []).length ? ("已选 " + config.knowledgeBaseIds.length + " 个知识库") : "未选知识库");
    } else if (node.type === "http") {
      lines.push((config.method || "GET") + " " + (config.url || "未填地址"));
    } else if (node.type === "text_join") {
      lines.push(String(config.template || "").trim().slice(0, 48) || "文本拼接");
    } else if (node.type === "assigner") {
      lines.push((config.assignments || []).map((item) => item.key).filter(Boolean).join("、") || "变量赋值");
    } else if (node.type === "aggregator") {
      lines.push((config.groups || []).map((item) => item.name).filter(Boolean).join("、") || "变量聚合");
    } else if (node.type === "list_op") {
      lines.push(config.source || "列表操作");
    } else if (node.type === "extract") {
      lines.push((config.fields || []).map((item) => item.key).filter(Boolean).join("、") || "信息提取");
    } else if (node.type === "rewrite") {
      lines.push(hubLlmLine(config) || "问题优化");
      if (config.useHistory !== false) lines.push("结合历史对话");
    } else if (node.type === "subapp") {
      const sname = config.appId ? ((window.__hubAppNames && window.__hubAppNames[config.appId]) || (typeof an !== "undefined" && (an.find((a) => a.id === config.appId) || {}).name) || "已选子应用") : "";
      lines.push(sname || "未选已发布应用");
    } else if (node.type === "export") {
      lines.push(((config.format || "docx").toUpperCase()) + " · " + (config.filename || "导出文档"));
    } else if (node.type === "form") {
      lines.push((config.fields || []).map((item) => item.label || item.key).filter(Boolean).join("、") || "表单确认");
    } else if (node.type === "handoff") {
      lines.push(String(config.reason || "").trim().slice(0, 48) || "转接人工客服");
    } else if (node.type === "end") {
      const outs = (config.outputs || []).filter((o) => o && o.variable);
      lines.push(outs.length ? ("输出 " + outs.map((o) => o.variable).join("、")) : "结束流程");
    } else if (node.type === "iteration") {
      lines.push(config.source ? ("数组：" + config.source) : "独立迭代");
    } else if (node.type === "loop") {
      lines.push(config.mode === "condition" ? ("条件循环 · 最多 " + (config.maxIterations || 10) + " 次") : ("逐项循环 · " + (config.split || "lines")));
    } else if (node.desc) lines.push(node.desc);
    else lines.push((hl[kind] && hl[kind].name) || node.type);
    const labels = hubOutletLabels(node);
    const position = node.position || { x: 0, y: 0 };
    return {
      id: node.id,
      type: "flow",
      position: { x: position.x || 0, y: position.y || 0 },
      data: {
        kind, title: node.title, hubType: node.type, entry, desc: node.desc || "", config, onError: node.onError || "stop",
        lines: node.type === "llm" ? lines.filter(Boolean) : (node.type === "start" ? lines : (lines.length ? lines : [" "])),
        allowUpload: !!config.allowUpload,
        code: node.type === "code" ? String(config.code || "") : "",
        branches: labels && labels.length ? labels : undefined,
      },
    };
  }).filter(Boolean);
  if (!nodes.length) return null;
  const edges = (flow.edges || []).map((edge) => {
    const item = { id: edge.id, source: edge.source, target: edge.target };
    const handle = hubCanvasHandle(byId[edge.source], edge.sourceHandle);
    if (handle) item.sourceHandle = handle;
    return item;
  });
  return { nodes, edges };
};

window.__hubTryStep = async (canvasNode) => {
  const app = window.__hubFlowApp;
  if (!app) return;
  const mask = hubMask(
    '<div class="row"><h2 class="grow">试这一步</h2><button type="button" class="btn" data-act="close">关闭</button></div>'
    + '<p class="faint" data-act="title">只跑这一节点。手填的假数据单条不能超过 ' + HUB_DEBUG_INPUT_MAX + " 个字，超了会拒绝，不会送给模型。</p>"
    + '<div data-act="body">正在看这一步要哪些数据…</div>'
  );
  const body = mask.querySelector("[data-act=body]");
  let flow = null;
  let nodeId = "";
  try {
    const draft = await hubApi("GET", "/apps/" + encodeURIComponent(app.id) + "/draft");
    flow = draft.draft && draft.draft.flow;
    const nodes = (flow && flow.nodes) || [];
    const title = canvasNode && canvasNode.data && canvasNode.data.title;
    const found = nodes.find((item) => item.id === canvasNode.id) || nodes.find((item) => item.title === title);
    if (!found) throw new Error("画布上的「" + (title || "这一步") + "」还没写进已保存的流程");
    nodeId = found.id;
    mask.querySelector("[data-act=title]").textContent = "只跑「" + found.title + "」。假数据单条最多 " + HUB_DEBUG_INPUT_MAX + " 个字，超了拒绝，不会送给模型。";
    const needs = await hubApi("POST", "/apps/" + encodeURIComponent(app.id) + "/flow/debug-node", {
      flow, nodeId, needsOnly: true,
    });
    const fields = needs.needs || [];
    body.innerHTML = (fields.length ? fields.map((item) => (
      '<div class="faint">' + hubEsc(item.label || item.key) + (item.hidden ? " · 隐藏并预填" : "") + '</div><textarea class="textarea" data-key="' + hubEsc(item.key) + '" aria-label="' + hubEsc(item.label || item.key) + '" style="min-height:64px;margin:6px 0 10px"></textarea>'
    )).join("") : '<p class="faint">这一步不用填假数据。</p>')
      + '<button type="button" class="btn primary" data-act="run">跑这一步</button><pre class="hub-out" data-act="out"></pre>';
    body.querySelector("[data-act=run]").onclick = async () => {
      const inputs = {};
      body.querySelectorAll("textarea").forEach((box) => {
        inputs[box.getAttribute("data-key")] = box.value;
        if (box.value.length > HUB_DEBUG_INPUT_MAX) box.setAttribute("data-long", "1");
        else box.removeAttribute("data-long");
      });
      const tooLong = Object.keys(inputs).filter((key) => inputs[key].length > HUB_DEBUG_INPUT_MAX);
      const out = body.querySelector("[data-act=out]");
      if (tooLong.length) {
        out.textContent = "「" + tooLong[0] + "」超过 " + HUB_DEBUG_INPUT_MAX + " 个字，已拒绝，不会送给模型。";
        return;
      }
      out.textContent = "正在跑…";
      try {
        const result = await hubApi("POST", "/apps/" + encodeURIComponent(app.id) + "/flow/debug-node", { flow, nodeId, inputs });
        if (!result.ok) out.textContent = result.error || "这一步没有跑成";
        else out.textContent = result.output || result.reply || result.detail || "跑完了，没有文字输出";
      } catch (err) {
        out.textContent = err.message || "没有跑成";
      }
    };
  } catch (err) {
    body.innerHTML = '<p class="hub-invite-error">' + hubEsc(err.message || "不能单跑这一步") + "</p>";
  }
};

window.__hubRuns = async (app) => {
  const mask = hubMask(
    '<div class="row"><h2 class="grow">运行记录</h2><button type="button" class="btn" data-act="close">关闭</button></div>'
    + '<div class="hub-split"><div data-act="list">正在读取…</div><div data-act="detail" class="faint">点一条看那一次每一步的结果。正在跑的这一次仍在调试运行里看。</div></div>'
  );
  try {
    const rows = await hubApi("GET", "/apps/" + encodeURIComponent(app.id) + "/flow-runs?limit=30");
    const list = mask.querySelector("[data-act=list]");
    if (!rows.length) {
      list.innerHTML = '<p class="faint">还没有运行记录</p>';
      return;
    }
    list.innerHTML = rows.map((row) => (
      '<button type="button" class="list-row hub-pick" data-id="' + hubEsc(row.id) + '"><div class="grow"><strong>'
      + hubEsc(row.question || "（没有问题）") + "</strong><div class=\"faint\">" + hubEsc(row.status) + " · " + hubEsc(hubShort(row.createdAt)) + "</div></div></button>"
    )).join("");
    list.querySelectorAll("[data-id]").forEach((button) => {
      button.onclick = async () => {
        const detail = mask.querySelector("[data-act=detail]");
        detail.textContent = "正在读取…";
        try {
          const runIdVal = button.getAttribute("data-id");
          const data = await hubApi("GET", "/flow-runs/" + encodeURIComponent(runIdVal));
          const steps = (data.steps || []).map((step) => (
            "<li><strong>" + hubEsc(step.name || "步骤") + "</strong> " + hubEsc(step.detail || step.status || "") + "</li>"
          )).join("");
          const outs = data.outputs || {};
          const outKeys = Object.keys(outs);
          const hasBundle = outKeys.length > 0 || !!data.answer;
          const outHtml = outKeys.map((kName) => {
            const raw = outs[kName];
            let parsed = raw;
            if (typeof raw === "string") {
              const t = raw.trim();
              if ((t.startsWith("{") && t.endsWith("}")) || (t.startsWith("[") && t.endsWith("]"))) {
                try { parsed = JSON.parse(t); } catch { parsed = raw; }
              }
            }
            if (parsed && typeof parsed === "object" && !Array.isArray(parsed) && parsed.id && (parsed.downloadUrl || parsed.name)) {
              const url = parsed.downloadUrl || ("/api/uploads/" + encodeURIComponent(parsed.id) + "/download");
              return '<div class="hub-field-row"><strong>' + hubEsc(kName) + '</strong><a class="btn sm primary" style="text-decoration:none" href="' + hubEsc(url) + '" download="' + hubEsc(parsed.name || kName) + '">下载 ' + hubEsc(parsed.name || "文件") + '</a></div>';
            }
            if (Array.isArray(parsed) && parsed.length && parsed[0] && parsed[0].id) {
              return '<div class="hub-field-row"><strong>' + hubEsc(kName) + '</strong><span class="faint">共 ' + parsed.length + ' 个文件（已包含在上方 .zip 打包下载中）</span></div>';
            }
            const text = typeof parsed === "string" ? parsed : JSON.stringify(parsed);
            if (text.length > 160 || /markdown|^md$/i.test(kName)) {
              return '<div style="margin:8px 0"><div style="font-size:12px;font-weight:600;margin-bottom:4px">' + hubEsc(kName) + '（' + text.length + ' 字）</div><pre class="hub-out" style="max-height:180px;overflow:auto">' + hubEsc(text.slice(0, 1200)) + (text.length > 1200 ? "\n…（完整内容请点上方打包下载）" : "") + '</pre></div>';
            }
            return '<div class="hub-field-row"><strong>' + hubEsc(kName) + '</strong><span>' + hubEsc(text) + '</span></div>';
          }).join("");
          const bundleBar = hasBundle
            ? '<div class="hub-bundle-bar" style="margin-bottom:10px"><div style="flex:1"><strong>一键打包下载全部产物</strong><div class="faint" style="font-size:11px">含 Markdown 正文与图片目录（.zip）</div></div><a class="btn sm primary" style="text-decoration:none" href="/api/flow-runs/' + encodeURIComponent(runIdVal) + '/bundle.zip" download="result-' + hubEsc(runIdVal.slice(0, 8)) + '.zip">打包下载 .zip</a></div>'
            : "";
          detail.innerHTML = bundleBar
            + (data.question ? "<p style=\"margin-bottom:8px\">" + hubEsc(data.question) + "</p>" : "")
            + outHtml
            + "<div style=\"font-size:12px;font-weight:600;margin:10px 0 4px\">执行步骤</div><ul>" + (steps || "<li>没有步骤</li>") + "</ul>"
            + (data.answer ? "<pre class=\"hub-out\">" + hubEsc(data.answer) + "</pre>" : "")
            + (data.error ? "<p class=\"hub-invite-error\">" + hubEsc(data.error) + "</p>" : "");
        } catch (err) {
          detail.innerHTML = '<p class="hub-invite-error">' + hubEsc(err.message || "没有打开") + "</p>";
        }
      };
    });
    const firstBtn = list.querySelector("[data-id]");
    if (firstBtn) firstBtn.click();
  } catch (err) {
    mask.querySelector("[data-act=list]").innerHTML = '<p class="hub-invite-error">' + hubEsc(err.message || "没有读取") + "</p>";
  }
};

window.__hubDeptCell = (row) => {
  if (!hubAdmin() || !row.id) return row.dept || "未分配";
  const depts = window.__hubDepts || [];
  return n.jsxs("select", {
    className: "select sm",
    "aria-label": (row.name || "成员") + "的部门",
    value: row.deptId || "",
    onChange: (event) => window.__hubSetMemberDept(row, event.target.value),
    children: [n.jsx("option", { value: "", children: "未分配" }, "none")].concat(
      depts.map((item) => n.jsx("option", { value: item.id, children: item.name }, item.id))
    ),
  });
};

window.__hubSetMemberDept = async (row, deptId) => {
  try {
    await hubApi("PATCH", "/users/" + encodeURIComponent(row.id), { deptId: deptId || null });
    await hubReloadMembers();
    if (window.__hubRender) window.__hubRender();
  } catch (err) {
    window.alert(err.message || "没有改成");
  }
};

function hubDeptOptions(selected) {
  const depts = window.__hubDepts || [];
  return '<option value="">无（作为一级部门）</option>' + depts.map((item) => (
    '<option value="' + hubEsc(item.id) + '"' + (item.id === selected ? " selected" : "") + ">" + hubEsc(item.name) + "</option>"
  )).join("");
}

window.__hubDepartments = async () => {
  if (!hubAdmin()) return;
  const mask = hubMask(
    '<div class="row"><h2 class="grow">管理部门</h2><button type="button" class="btn" data-act="close">关闭</button></div>'
    + '<p class="faint">可以有上下级。邀请成员和成员表都从这里选，新人不再全是未分配。</p>'
    + '<div class="row" style="gap:8px;margin:8px 0"><input class="input" aria-label="部门名称" placeholder="例如客服中心" style="flex:1">'
    + '<select class="select" aria-label="上级部门"></select><button type="button" class="btn primary" data-act="add">新建</button></div>'
    + '<p class="hub-invite-error" data-act="err"></p><div data-act="list"></div>'
  );
  const err = mask.querySelector("[data-act=err]");
  const parent = mask.querySelector("select");
  const reload = async () => {
    const res = await hubTry("/departments");
    window.__hubDepts = res.ok ? (res.data || []) : [];
    parent.innerHTML = hubDeptOptions("");
    const names = {};
    window.__hubDepts.forEach((item) => { names[item.id] = item.name; });
    const list = mask.querySelector("[data-act=list]");
    if (!window.__hubDepts.length) {
      list.innerHTML = '<p class="faint">还没有部门</p>';
      return;
    }
    list.innerHTML = '<table class="table"><thead><tr><th>部门</th><th>上级</th><th>人数</th><th></th></tr></thead><tbody>'
      + window.__hubDepts.map((item) => (
        "<tr data-id=\"" + hubEsc(item.id) + "\"><td>" + hubEsc(item.name) + "</td><td>" + hubEsc(names[item.parentId] || "—")
        + "</td><td>" + (item.memberCount || 0) + "</td><td>"
        + '<button type="button" class="btn sm" data-do="rename">改名</button> '
        + '<button type="button" class="btn sm danger" data-do="del">删除</button></td></tr>'
      )).join("") + "</tbody></table>";
    list.querySelectorAll("tr").forEach((row) => {
      const id = row.getAttribute("data-id");
      const item = window.__hubDepts.find((dept) => dept.id === id);
      const rename = row.querySelector("[data-do=rename]");
      if (rename) rename.onclick = async () => {
        const name = window.prompt("部门名称", item.name);
        if (!name || !name.trim()) return;
        try {
          await hubApi("PATCH", "/departments/" + encodeURIComponent(id), { name: name.trim() });
          await reload();
          await hubReloadMembers();
        } catch (error) { err.textContent = error.message || "没有改成"; }
      };
      const del = row.querySelector("[data-do=del]");
      if (del) del.onclick = async () => {
        if (!window.confirm("删除「" + item.name + "」？下面还有人或还有子部门时会拒绝。")) return;
        try {
          await hubApi("DELETE", "/departments/" + encodeURIComponent(id));
          await reload();
        } catch (error) { err.textContent = error.message || "没有删掉"; }
      };
    });
  };
  mask.querySelector("[data-act=add]").onclick = async () => {
    const name = mask.querySelector("input").value.trim();
    err.textContent = "";
    if (!name) {
      err.textContent = "请填写部门名称";
      return;
    }
    try {
      await hubApi("POST", "/departments", { name, parentId: parent.value || null });
      mask.querySelector("input").value = "";
      await reload();
    } catch (error) { err.textContent = error.message || "没有建成"; }
  };
  reload();
};

function hubSecretRows(items) {
  if (!items.length) return '<p class="faint">还没有密钥。名单里不会出现钥匙原文。</p>';
  return '<table class="table"><thead><tr><th>名字</th><th>用途</th><th>更新时间</th><th></th></tr></thead><tbody>'
    + items.map((item) => {
      const used = (item.usedBy || []).join("、");
      const purpose = item.purpose === "provider" ? "模型服务商" : (item.note || "工具");
      return "<tr data-id=\"" + hubEsc(item.id) + "\"><td>" + hubEsc(item.name) + "</td><td>" + hubEsc(used || purpose)
        + "</td><td class=\"faint\">" + hubEsc(hubShort(item.updatedAt)) + "</td><td>"
        + (hubAdmin() && item.purpose !== "provider"
          ? '<button type="button" class="btn sm" data-do="rotate">换一把</button> <button type="button" class="btn sm danger" data-do="del">删除</button>'
          : "") + "</td></tr>";
    }).join("") + "</tbody></table>";
}

window.__hubSecrets = async () => {
  const mask = hubMask(
    '<div class="row"><h2 class="grow">密钥库</h2><button type="button" class="btn" data-act="close">关闭</button></div>'
    + '<p class="faint">我们去调用别人的系统时用的钥匙。页面上永远看不到钥匙原文。和应用的 API 密钥不是一回事。</p>'
    + (hubAdmin()
      ? '<div class="row" style="gap:8px;margin:8px 0;flex-wrap:wrap"><input class="input" aria-label="密钥名字" placeholder="名字" style="width:140px">'
        + '<input class="input" aria-label="钥匙" type="password" placeholder="钥匙" autocomplete="new-password" style="width:180px">'
        + '<input class="input" aria-label="备注" placeholder="备注" style="width:140px">'
        + '<button type="button" class="btn primary" data-act="add">新增</button></div>'
      : '<p class="faint">你只能看名单，不能新增或删除。</p>')
    + '<p class="hub-invite-error" data-act="err"></p><div data-act="list">正在读取…</div>'
  );
  const err = mask.querySelector("[data-act=err]");
  const reload = async () => {
    const res = await hubTry("/secrets");
    const list = mask.querySelector("[data-act=list]");
    if (!res.ok) {
      list.innerHTML = '<p class="hub-invite-error">' + hubEsc(hubDetail(res.data)) + "</p>";
      return;
    }
    const items = (res.data || []).map((item) => {
      const copy = Object.assign({}, item);
      delete copy.value;
      return copy;
    });
    list.innerHTML = hubSecretRows(items);
    list.querySelectorAll("tr").forEach((row) => {
      const id = row.getAttribute("data-id");
      const item = items.find((secret) => secret.id === id);
      const rotate = row.querySelector("[data-do=rotate]");
      if (rotate) rotate.onclick = async () => {
        const value = window.prompt("换一把新的钥匙。原文不会留在页面上。");
        if (!value) return;
        try {
          await hubApi("PATCH", "/secrets/" + encodeURIComponent(id), { value });
          await reload();
        } catch (error) { err.textContent = error.message || "没有换"; }
      };
      const del = row.querySelector("[data-do=del]");
      if (del) del.onclick = async () => {
        if (!window.confirm("删除「" + item.name + "」？正在用它的工具会跟着失效。")) return;
        try {
          await hubApi("DELETE", "/secrets/" + encodeURIComponent(id));
          await reload();
        } catch (error) { err.textContent = error.message || "没有删掉"; }
      };
    });
  };
  const add = mask.querySelector("[data-act=add]");
  if (add) add.onclick = async () => {
    const name = mask.querySelector('[aria-label="密钥名字"]').value.trim();
    const value = mask.querySelector('[aria-label="钥匙"]').value;
    const note = mask.querySelector('[aria-label="备注"]').value.trim();
    err.textContent = "";
    try {
      await hubApi("POST", "/secrets", { name, value, note });
      mask.querySelector('[aria-label="钥匙"]').value = "";
      await reload();
    } catch (error) { err.textContent = error.message || "没有放进去"; }
  };
  reload();
};

function hubGuestPage({ token }) {
  const [meta, setMeta] = k.useState(null);
  const [error, setError] = k.useState("");
  const [messages, setMessages] = k.useState([]);
  const [draft, setDraft] = k.useState("");
  const [busy, setBusy] = k.useState(false);
  const [card, setCard] = k.useState(null);
  const [form, setForm] = k.useState({});
  const storeKey = "hub-guest:" + token;

  const remember = (next) => {
    setCard(next);
    if (next) sessionStorage.setItem(storeKey, JSON.stringify(next));
    else sessionStorage.removeItem(storeKey);
  };

  k.useEffect(() => {
    let on = true;
    fetch("/api/share/" + encodeURIComponent(token))
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(hubDetail(data));
        if (!on) return;
        setMeta(data);
        const saved = sessionStorage.getItem(storeKey);
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            if (parsed && parsed.pending && parsed.resumeToken) setCard(parsed);
          } catch { /* 坏的存档丢掉 */ }
        }
        if (data.opening) setMessages([{ id: "open", role: "bot", content: data.opening }]);
      })
      .catch((err) => { if (on) setError(err.message || "这个链接打不开"); });
    return () => { on = false; };
  }, [token]);

  const historyOf = (list) => list.filter((item) => item.role === "user" || item.role === "bot").slice(-20).map((item) => ({
    role: item.role === "bot" ? "assistant" : "user",
    content: String(item.content || "").slice(0, 4000),
  }));

  const consume = async (res, list) => {
    if (!res.ok || !res.body) {
      let message = "没有发出去";
      try { message = hubDetail(await res.json()); } catch { /* 保持上面的说明 */ }
      throw new Error(message);
    }
    let content = "";
    let hold = null;
    let runId = "";
    let resumeToken = "";
    const id = "b" + Date.now();
    setMessages(list.concat([{ id, role: "bot", content: "" }]));
    await hubReadSse(res, (event) => {
      if (event.type === "token" && event.text) content += event.text;
      if (event.type === "input_required" || event.type === "confirm_required") {
        hold = event;
        if (event.runId) runId = event.runId;
      }
      if (event.type === "paused") {
        if (event.runId) runId = event.runId;
        if (event.resumeToken) resumeToken = event.resumeToken;
      }
      if (event.type === "error") content = content || event.message || "出错了";
      setMessages(list.concat([{ id, role: "bot", content }]));
    });
    if (hold && resumeToken) {
      remember({ pending: hold, runId: runId || hold.runId, resumeToken });
      setForm({});
    } else {
      remember(null);
    }
    if (/过期|自动取消|重新/.test(content) && !hold) remember(null);
    setMessages(list.concat([{ id, role: "bot", content: content || (hold ? "请先填下面这一步" : "（没有返回文字）") }]));
  };

  const ask = async () => {
    const question = draft.trim();
    if (!question || busy) return;
    if (question.length > 4000) {
      setError("问题不能超过 4000 个字");
      return;
    }
    setError("");
    setBusy(true);
    const next = messages.concat([{ id: "u" + Date.now(), role: "user", content: question }]);
    setMessages(next);
    setDraft("");
    try {
      const res = await fetch("/api/share/" + encodeURIComponent(token) + "/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, history: historyOf(messages) }),
      });
      await consume(res, next);
    } catch (err) {
      setError(err.message || "没有发出去");
    } finally {
      setBusy(false);
    }
  };

  const resume = async (payload) => {
    if (!card || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/share/" + encodeURIComponent(token) + "/resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ runId: card.runId, resumeToken: card.resumeToken, ...payload }),
      });
      await consume(res, messages);
    } catch (err) {
      const message = err.message || "没有继续";
      setError(message);
      if (/过期|无效|取消/.test(message)) remember(null);
    } finally {
      setBusy(false);
    }
  };

  const pending = card && card.pending;
  return n.jsxs("div", { className: "guest-page", children: [
    n.jsxs("header", { className: "guest-bar", children: [
      n.jsx("span", { className: "nav-logo", children: "枢" }),
      n.jsxs("div", { children: [
        n.jsx("strong", { children: meta ? meta.name : "访客对话" }),
        n.jsx("div", { className: "faint", children: "只有对话，没有工作台菜单" }),
      ] }),
    ] }),
    error ? n.jsx("p", { className: "guest-error", children: error }) : null,
    n.jsx("div", { className: "guest-log", children: messages.map((item) => n.jsx("div", {
      className: "msg " + (item.role === "user" ? "user" : ""),
      children: n.jsx("div", { className: "bubble", children: item.content }),
    }, item.id)) }),
    pending && pending.kind === "form" ? n.jsxs("div", { className: "card guest-card", children: [
      n.jsx("strong", { children: pending.title || "请填写" }),
      n.jsx("p", { children: pending.prompt || "" }),
      (pending.fields || []).map((field) => n.jsxs("label", { className: "guest-field", children: [
        field.label || field.key,
        n.jsx("input", {
          className: "input",
          "aria-label": field.label || field.key,
          placeholder: field.placeholder || "",
          value: form[field.key] || "",
          onChange: (event) => setForm({ ...form, [field.key]: event.target.value }),
        }),
      ] }, field.key)),
      n.jsx("button", { type: "button", className: "btn primary", disabled: busy, onClick: () => resume({ answer: form }), children: "提交并继续" }),
    ] }) : null,
    pending && pending.kind === "choice" ? n.jsxs("div", { className: "card guest-card", children: [
      n.jsx("strong", { children: pending.title || "请选择" }),
      n.jsx("p", { children: pending.prompt || "" }),
      n.jsx("div", { className: "row", style: { gap: 8, flexWrap: "wrap" }, children: (pending.options || []).map((option) => n.jsx("button", {
        type: "button", className: "btn", disabled: busy, onClick: () => resume({ choice: option.id }), children: option.label,
      }, option.id)) }),
    ] }) : null,
    pending && pending.kind === "confirm" ? n.jsxs("div", { className: "card guest-card", children: [
      n.jsx("strong", { children: "这一步会改数据" }),
      n.jsx("p", { children: (pending.toolName || "工具") + (pending.description ? "：" + pending.description : "") }),
      n.jsxs("div", { className: "row", style: { gap: 8 }, children: [
        n.jsx("button", { type: "button", className: "btn primary", disabled: busy, onClick: () => resume({ approve: true }), children: "确认执行" }),
        n.jsx("button", { type: "button", className: "btn", disabled: busy, onClick: () => resume({ approve: false }), children: "取消" }),
      ] }),
    ] }) : null,
    n.jsxs("form", { className: "guest-ask", onSubmit: (event) => { event.preventDefault(); ask(); }, children: [
      n.jsx("input", {
        className: "input",
        "aria-label": "问题",
        placeholder: "输入你的问题",
        value: draft,
        onChange: (event) => setDraft(event.target.value),
      }),
      n.jsx("button", { className: "btn primary", type: "submit", disabled: busy, children: busy ? "正在回答…" : "发送" }),
    ] }),
  ] });
}
function hubScheduleLine(config) {
  const mode = (config && config.mode) || "visual";
  if (mode === "cron") return (config && config.cronExpression) || "Cron";
  const time = (config && config.time) || "09:00";
  const frequency = (config && config.frequency) || "daily";
  if (frequency === "hourly") return "每小时第 " + String((config && config.minute) || 0) + " 分";
  if (frequency === "weekly") {
    const names = ["日", "一", "二", "三", "四", "五", "六"];
    const days = ((config && config.weekdays) || []).map((day) => names[day] || "").join("");
    return "每周" + (days || "？") + " " + time;
  }
  if (frequency === "monthly") {
    const md = ((config && config.monthDays) || [1]).slice().sort((a, b) => a - b);
    return "每月 " + md.join("、") + " 日 " + time;
  }
  return "每天 " + time;
}

function hubId(prefix) {
  const bytes = new Uint8Array(8);
  if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(bytes);
  let hex = "";
  bytes.forEach((value) => { hex += value.toString(16).padStart(2, "0"); });
  return (prefix + hex).slice(0, 40);
}

function hubHex(bytes) {
  const list = new Uint8Array(bytes);
  if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(list);
  let hex = "";
  list.forEach((value) => { hex += value.toString(16).padStart(2, "0"); });
  return hex;
}

function hubUniqueTitle(nodes, title) {
  const used = {};
  (nodes || []).forEach((node) => { used[node.title] = true; });
  let name = String(title || "节点").replace(/[{}.]/g, "").trim().slice(0, 30) || "节点";
  if (!used[name]) return name;
  let index = 2;
  while (used[(name + index).slice(0, 30)]) index += 1;
  return (name + index).slice(0, 30);
}

function hubDefaultConfig(kind) {
  if (kind === "start") return { fields: [], allowUpload: true };
  if (kind === "trigger_schedule") {
    return {
      mode: "visual", frequency: "daily", time: "09:00", minute: 0, weekdays: [], monthDays: [1],
      timezone: "Asia/Shanghai", cronExpression: "",
    };
  }
  if (kind === "trigger_webhook") {
    return {
      token: hubHex(16), method: "POST", contentType: "application/json",
      headers: [], params: [], body: [], statusCode: 200, responseBody: "ok",
    };
  }
  if (kind === "note") return { text: "" };
  if (kind === "choice") return { prompt: "", options: [{ id: "a", label: "选项 1" }, { id: "b", label: "选项 2" }], allowNote: false, maxRounds: 3 };
  if (kind === "form") return { prompt: "", fields: [{ key: "field1", label: "字段 1", type: "text", required: false }] };
  if (kind === "classify") return { modelConfigId: null, input: "{{开始.用户问题}}", categories: [{ id: "a", label: "分类 1", hint: "" }, { id: "b", label: "分类 2", hint: "" }] };
  if (kind === "extract") return { modelConfigId: null, input: "{{开始.用户问题}}", fields: [{ key: "字段1", type: "string", hint: "" }] };
  if (kind === "rewrite") {
    return {
      modelConfigId: null, query: "{{开始.用户问题}}", useHistory: true, historyTurns: 6,
      prompt: "结合历史对话补全当前问题中的省略和指代，输出一个语义完整的独立检索问题。只输出改写后的问题，不要解释。",
    };
  }
  if (kind === "subapp") return { appId: null, question: "{{开始.用户问题}}", fields: {} };
  if (kind === "export") return { format: "docx", template: "report", title: "", content: "", filename: "导出文档" };
  if (kind === "agent") return { modelConfigId: null, instruction: "", query: "{{开始.用户问题}}", toolIds: [], maxSteps: 5 };
  if (kind === "knowledge") return { knowledgeBaseIds: [], query: "{{开始.用户问题}}", mode: "hybrid", topK: 5, threshold: 0 };
  if (kind === "branch") return { conditions: [{ id: "c1", label: "条件成立", match: "all", rules: [{ left: "", op: "not_empty", right: "" }] }] };
  if (kind === "iteration") return { source: "", outputVar: "", maxItems: 30 };
  if (kind === "loop") {
    return {
      mode: "condition",
      variables: [{ key: "count", initialValue: "0", updateMode: "inc", updateValue: "1" }],
      breakMatch: "all", breakConditions: [], maxIterations: 10,
      source: "", split: "lines", separator: "", maxItems: 10, collect: "",
    };
  }
  if (kind === "code") return { code: "def main() -> dict:\n    return {\"结果\": \"\"}\n", inputs: {}, outputs: ["结果"] };
  if (kind === "list_op") return { source: "", contains: "", sort: "none", take: 0, pick: "all" };
  if (kind === "aggregator") return { groups: [{ name: "结果", variables: [] }] };
  if (kind === "assigner") return { assignments: [] };
  if (kind === "http") return { method: "GET", url: "", headers: "", body: "", timeout: 30 };
  if (kind === "text_join") return { template: "" };
  if (kind === "reply") return { content: "" };
  if (kind === "handoff") return { reason: "" };
  if (kind === "tool") return { toolId: null, args: {}, confirm: false };
  return {};
}

const HUB_ENTRY_KIND = { start: 1, trigger_schedule: 1, trigger_webhook: 1 };
const HUB_ENTRY_TITLE = { start: "用户输入", trigger_schedule: "定时触发", trigger_webhook: "Webhook", note: "便签" };

// 连续的修改（比如两个出口先后连线、边输入边自动保存）排成一队，每次都读最新草稿，不会互相覆盖。
let hubMutateQueue = Promise.resolve();
function hubMutateFlow(change, appId) {
  const targetAppId = appId || (window.__hubFlowApp && window.__hubFlowApp.id);
  const run = hubMutateQueue.then(() => hubMutateFlowNow(change, targetAppId));
  hubMutateQueue = run.catch(() => {});
  return run;
}

async function hubMutateFlowNow(change, appId) {
  const targetId = appId || (window.__hubFlowApp && window.__hubFlowApp.id);
  if (!targetId) throw new Error("还没打开流程");
  const loaded = await hubApi("GET", "/apps/" + encodeURIComponent(targetId) + "/draft");
  const draft = loaded.draft;
  if (!draft || !draft.flow) throw new Error("这份流程还读不出来");
  change(draft.flow);
  await hubApi("PUT", "/apps/" + encodeURIComponent(targetId) + "/draft", draft);
  if (window.__hubDraftFlow) window.__hubDraftFlow[targetId] = draft.flow;
  if (window.__hubFlowApp && window.__hubFlowApp.id === targetId && window.__hubLoadCanvas && window.__hubSetCanvasNodes) {
    const view = await window.__hubLoadCanvas(targetId);
    if (view && view.nodes) {
      window.__hubSetCanvasNodes(view.nodes);
      window.__hubSetCanvasEdges(view.edges || []);
    }
  }
}

function hubReplacePlaceholder(flow, kind, config, title, nodeId) {
  const placeholder = (flow.nodes || []).find((node) => node.type === "start_placeholder" && (!nodeId || node.id === nodeId));
  if (!placeholder) return null;
  const before = (flow.edges || []).map((edge) => [edge.id, edge.source, edge.sourceHandle, edge.target].join(":"));
  placeholder.type = kind;
  placeholder.config = config;
  if (!placeholder.title || placeholder.title === "选择开始方式") placeholder.title = title;
  const after = (flow.edges || []).map((edge) => [edge.id, edge.source, edge.sourceHandle, edge.target].join(":"));
  if (before.join("|") !== after.join("|")) throw new Error("更换开始方式不能改掉原来的连线");
  return placeholder.id;
}

// Workflow 画布不展示对话里的「用户问题」。上传文件仍显示，并标成旧版入口。
function hubWorkflowCanvas(app) {
  return !!(app && app.type === "workflow");
}

window.__hubAddEntry = async (kind, extra) => {
  extra = extra || {};
  await hubMutateFlow((flow) => {
    if ((flow.nodes || []).length >= 60) throw new Error("流程里最多 60 个节点");
    const wanted = extra.title || HUB_ENTRY_TITLE[kind] || "节点";
    const config = extra.config || hubDefaultConfig(kind);
    if (extra.text != null && kind === "note") config.text = String(extra.text).slice(0, 500);
    if (HUB_ENTRY_KIND[kind] && (flow.nodes || []).some((node) => node.type === "start") && kind === "start") {
      throw new Error("用户输入只能有一个");
    }
    const placeholder = (flow.nodes || []).find((node) => node.type === "start_placeholder");
    if (placeholder && HUB_ENTRY_KIND[kind]) {
      const title = hubUniqueTitle(flow.nodes.filter((node) => node !== placeholder), wanted);
      hubReplacePlaceholder(flow, kind, config, title, placeholder.id);
      placeholder.desc = String(extra.desc || "").slice(0, 100);
      if (extra.position) placeholder.position = { x: extra.position.x || 0, y: extra.position.y || 0 };
      return;
    }
    const node = {
      id: hubId("n"), type: kind, title: hubUniqueTitle(flow.nodes, wanted),
      desc: String(extra.desc || "").slice(0, 100),
      position: extra.position
        ? { x: extra.position.x || 0, y: extra.position.y || 0 }
        : (window.__hubPickPosition ? window.__hubPickPosition(flow, kind, extra) : { x: 80, y: 80 + (flow.nodes.length % 8) * 28 }),
      config, onError: "stop",
    };
    flow.nodes.push(node);
    if (extra.connectTo && kind !== "note") {
      flow.edges = flow.edges || [];
      flow.edges.push({ id: hubId("e"), source: node.id, sourceHandle: "out", target: extra.connectTo });
    }
  });
};

window.__hubUpdateNode = async (nodeId, change, appId) => {
  await hubMutateFlow((flow) => {
    const node = (flow.nodes || []).find((item) => item.id === nodeId);
    if (!node) throw new Error("这一步还没写进已保存的流程");
    change(node, flow);
  }, appId);
};

window.__hubDeleteNode = async (nodeId) => {
  await hubMutateFlow((flow) => {
    const node = (flow.nodes || []).find((item) => item.id === nodeId);
    if (!node) return;
    if (node.type === "start") throw new Error("对话里的用户输入不能删除");
    const entry = !!HUB_ENTRY_KIND[node.type];
    const others = (flow.nodes || []).filter((item) => item.id !== nodeId && HUB_ENTRY_KIND[item.type]);
    flow.edges = (flow.edges || []).filter((edge) => edge.source !== nodeId && edge.target !== nodeId);
    if (entry && !others.length) {
      node.type = "start_placeholder";
      node.title = "选择开始方式";
      node.desc = "";
      node.config = {};
      return;
    }
    flow.nodes = flow.nodes.filter((item) => item.id !== nodeId);
  });
  if (window.__hubClearSelection) window.__hubClearSelection();
};

// handle 缺省是普通出口 out（追加一条线）。给了 handle（条件、分类、选项、循环体等）就只保留这个出口的一条线，目标为空表示断开。
window.__hubConnectNode = async (sourceId, targetId, handle) => {
  if (!targetId && !handle) return;
  await hubMutateFlow((flow) => {
    flow.edges = flow.edges || [];
    if (handle) {
      flow.edges = flow.edges.filter((edge) => !(edge.source === sourceId && (edge.sourceHandle || "out") === handle));
      if (targetId) flow.edges.push({ id: hubId("e"), source: sourceId, sourceHandle: handle, target: targetId });
      return;
    }
    if (flow.edges.some((edge) => edge.source === sourceId && edge.target === targetId && (edge.sourceHandle || "out") === "out")) return;
    flow.edges.push({ id: hubId("e"), source: sourceId, sourceHandle: "out", target: targetId });
  });
};

// 画布上直接拖线或删线时同步保存到草稿，并把画布句柄 b0/b1 还原成真实的 sourceHandle。
window.__hubConnectCanvas = (conn) => {
  if (!conn || !conn.source || !conn.target) return false;
  const flow = window.__hubDraftFlow && window.__hubFlowApp && window.__hubDraftFlow[window.__hubFlowApp.id];
  if (!flow) return false;
  const sourceNode = (flow.nodes || []).find((item) => item.id === conn.source);
  if (!sourceNode) return false;
  const ids = hubOutletIds(sourceNode);
  let handle = "out";
  if (ids && ids.length) {
    const match = /^b(\d+)$/.exec(String(conn.sourceHandle || ""));
    const index = match ? Number(match[1]) : 0;
    handle = ids[index] || ids[0];
  }
  window.__hubConnectNode(conn.source, conn.target, ids ? handle : undefined).catch(() => {});
  return true;
};

window.__hubDeleteCanvasEdges = (removed) => {
  const ids = (removed || []).map((edge) => edge && edge.id).filter(Boolean);
  if (!ids.length) return;
  hubMutateFlow((flow) => {
    flow.edges = (flow.edges || []).filter((edge) => ids.indexOf(edge.id) < 0);
  }).catch(() => {});
};

window.__hubOpenGlobals = async () => {
  const app = window.__hubFlowApp;
  if (!app) return;
  const loaded = await hubApi("GET", "/apps/" + encodeURIComponent(app.id) + "/draft");
  const flow = (loaded.draft || {}).flow || {};
  const list = (((flow.settings || {}).variables) || []).slice();
  const render = () => {
    const rows = list.filter((item) => item.valueType !== "llm").map((item) => (
      '<div class="row" style="gap:8px;margin:6px 0">'
      + '<span class="mono" style="min-width:110px">' + hubEsc(item.key) + "</span>"
      + '<span class="faint grow">' + hubEsc(item.defaultValue || "（空）") + "</span>"
      + '<button type="button" class="btn sm" data-drop="' + hubEsc(item.key) + '">删除</button></div>'
    )).join("") || '<p class="faint">还没有文本全局变量。</p>';
    const mask = hubMask(
      '<div class="row"><h2 class="grow">流程全局变量</h2><button type="button" class="btn" data-act="close">关闭</button></div>'
      + '<p class="faint">整个流程都能用 {{全局.变量名}} 读取，变量赋值节点可以更新它们。</p>'
      + '<div data-act="rows">' + rows + "</div>"
      + '<form data-act="add" class="row" style="gap:8px;margin-top:12px">'
      + '<input class="input sm" name="key" placeholder="变量名（如 状态）" aria-label="全局变量名" required />'
      + '<input class="input sm grow" name="val" placeholder="默认值" aria-label="全局变量默认值" />'
      + '<button type="submit" class="btn sm primary">添加</button></form>'
      + '<p data-act="err" style="color:#b42318;margin-top:8px"></p>'
    );
    mask.querySelector("[data-act=close]").addEventListener("click", hubCloseMask);
    mask.querySelectorAll("[data-drop]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const key = btn.getAttribute("data-drop");
        try {
          await hubMutateFlow((f) => {
            f.settings = f.settings || { variables: [] };
            f.settings.variables = (f.settings.variables || []).filter((v) => v.key !== key);
          });
          const idx = list.findIndex((v) => v.key === key);
          if (idx >= 0) list.splice(idx, 1);
          render();
        } catch (err) { mask.querySelector("[data-act=err]").textContent = err.message || "没有删除"; }
      });
    });
    mask.querySelector("[data-act=add]").addEventListener("submit", async (event) => {
      event.preventDefault();
      const formEl = event.target;
      const key = formEl.key.value.trim();
      const defaultValue = formEl.val.value;
      if (!key) return;
      try {
        await hubMutateFlow((f) => {
          f.settings = f.settings || { variables: [] };
          f.settings.variables = f.settings.variables || [];
          if (f.settings.variables.some((v) => v.key === key)) throw new Error("已经有同名的全局变量");
          f.settings.variables.push({ key, label: key, valueType: "text", defaultValue });
        });
        list.push({ key, label: key, valueType: "text", defaultValue });
        render();
      } catch (err) { mask.querySelector("[data-act=err]").textContent = err.message || "没有添加"; }
    });
  };
  render();
};

window.__hubTakeAdd = (kind, position) => {
  const backend = HUB_ENTRY_KIND[kind] ? kind : HUB_FLOW_KIND[kind];
  if (!backend) return false;
  const item = typeof Id !== "undefined" ? Id.find((entry) => entry.kind === kind) : null;
  window.__hubAddEntry(backend, {
    position, title: item && item.name, desc: item && item.desc,
  }).catch((err) => { window.alert(err.message || "没有加进去"); });
  return true;
};

function hubIcon(parts) {
  return n.jsxs("svg", {
    width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
    strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: parts,
  });
}

function hubRailIcon(name) {
  if (name === "plus") return hubIcon([n.jsx("path", { key: "a", d: "M12 5v14M5 12h14" })]);
  if (name === "note") return hubIcon([n.jsx("path", { key: "a", d: "M7 4h8l4 4v12H7z" }), n.jsx("path", { key: "b", d: "M15 4v4h4M10 13h4M10 17h4" })]);
  if (name === "pointer") return hubIcon([n.jsx("path", { key: "a", d: "M5 3l6.5 17 2.2-6.3L20 11.5z" })]);
  if (name === "hand") return hubIcon([n.jsx("path", { key: "a", d: "M8 11V6.5a1.5 1.5 0 0 1 3 0V11M11 10V5.5a1.5 1.5 0 0 1 3 0V11M14 10.5V7.5a1.5 1.5 0 0 1 3 0V13c0 4-2 7-6 7H9.5C7 20 5 18 5 15.5V11a1.5 1.5 0 0 1 3 0" })]);
  if (name === "comment") return hubIcon([n.jsx("path", { key: "a", d: "M6 6h12a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H11l-4 3v-3H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" })]);
  if (name === "grid") return hubIcon([n.jsx("rect", { key: "a", x: "4", y: "4", width: "6", height: "6", rx: "1" }), n.jsx("rect", { key: "b", x: "14", y: "4", width: "6", height: "6", rx: "1" }), n.jsx("rect", { key: "c", x: "4", y: "14", width: "6", height: "6", rx: "1" }), n.jsx("rect", { key: "d", x: "14", y: "14", width: "6", height: "6", rx: "1" })]);
  return hubIcon([n.jsx("path", { key: "a", d: "M12 4v10M8 8l4-4 4 4" }), n.jsx("path", { key: "b", d: "M5 15v3a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3" })]);
}

function hubExportPng(nodes) {
  const canvas = document.createElement("canvas");
  canvas.width = 1400;
  canvas.height = 900;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#f5f7fb";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const list = nodes || [];
  if (!list.length) return;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  list.forEach((node) => {
    const x = (node.position && node.position.x) || 0;
    const y = (node.position && node.position.y) || 0;
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x + 240);
    maxY = Math.max(maxY, y + 100);
  });
  const scale = Math.min(1280 / Math.max(maxX - minX, 1), 800 / Math.max(maxY - minY, 1), 1);
  list.forEach((node) => {
    const x = 40 + (((node.position && node.position.x) || 0) - minX) * scale;
    const y = 40 + (((node.position && node.position.y) || 0) - minY) * scale;
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#d0d5dd";
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, 220, 72, 12);
    else ctx.rect(x, y, 220, 72);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#1d2939";
    ctx.font = "15px sans-serif";
    ctx.fillText(String((node.data && node.data.title) || "节点").slice(0, 14), x + 14, y + 42);
  });
  const link = document.createElement("a");
  link.download = "流程.png";
  link.href = canvas.toDataURL("image/png");
  link.click();
}

function HubCanvasRail({ hand, setHand, onAdd, nodes }) {
  const [open, setOpen] = k.useState(false);
  const [tab, setTab] = k.useState("nodes");
  const [query, setQuery] = k.useState("");
  const [composer, setComposer] = k.useState("");
  const [draft, setDraft] = k.useState("");
  const [msg, setMsg] = k.useState("");
  const [liveTools, setLiveTools] = k.useState(null);
  k.useEffect(() => {
    if (!open || tab !== "tools" || liveTools !== null) return;
    hubTry("/tools").then((res) => {
      if (res.ok && Array.isArray(res.data)) setLiveTools(res.data.filter((item) => item.enabled !== false));
      else setLiveTools([]);
    });
  }, [open, tab, liveTools]);
  const text = query.trim();
  const hasUser = (nodes || []).some((node) => (node.data || {}).hubType === "start" || (node.data || {}).entry === "user" || ((node.data || {}).kind === "start" && !(node.data || {}).hubType));
  const button = (label, icon, active, action) => n.jsx("button", {
    type: "button", title: label, "aria-label": label, onClick: action,
    style: {
      width: 36, height: 36, border: 0, borderRadius: 10, display: "grid", placeItems: "center", cursor: "pointer",
      background: active ? "#e8f1ff" : "transparent", color: active ? "#155eef" : "#667085",
    },
    children: hubRailIcon(icon),
  });
  const tell = (err) => setMsg((err && err.message) || "没有完成");
  const addKind = (kind, extra) => {
    setMsg("");
    window.__hubAddEntry(kind, extra).catch(tell);
  };
  const pickCatalog = (item) => {
    const backend = HUB_FLOW_KIND[item.kind];
    if (!backend) {
      if (onAdd) onAdd(item.kind);
      setMsg("「" + item.name + "」先放在画布上，刷新后还不会留下");
      return;
    }
    addKind(backend, { title: item.name, desc: item.desc });
  };
  const tabs = [["nodes", "节点"], ["tools", "工具"], ["start", "开始"], ["snippets", "Snippets"]];
  const catalog = typeof Id === "undefined" ? [] : Id.filter((item) => item.kind !== "sys" && item.kind !== "start" && item.kind !== "note");
  const cats = [];
  catalog.forEach((item) => { if (cats.indexOf(item.cat) < 0) cats.push(item.cat); });
  const tools = liveTools && liveTools.length ? liveTools : (typeof ya === "undefined" ? [] : ya);
  const starts = [
    { kind: "start", name: "用户输入", desc: "从对话里收下这一轮的话和上传的文件", badge: "最常用", color: "#3370ff", added: hasUser },
    { kind: "trigger_schedule", name: "定时触发", desc: "到点由平台另开一次运行，节点只交出触发时间", color: "#f79009" },
    { kind: "trigger_webhook", name: "Webhook", desc: "发布后给出地址。请求进来就另开一次运行", color: "#0e9384" },
  ];
  const row = (key, color, title, desc, action, extra) => n.jsxs("button", {
    type: "button", onClick: action,
    style: { display: "flex", gap: 10, alignItems: "flex-start", width: "100%", textAlign: "left", border: 0, background: "transparent", padding: "8px 14px", cursor: "pointer" },
    children: [
      n.jsx("span", { style: { width: 28, height: 28, borderRadius: 8, background: color || "#3370ff", color: "#fff", display: "grid", placeItems: "center", flex: "0 0 auto", fontSize: 12 }, children: String(title || "?").slice(0, 1) }),
      n.jsxs("span", { style: { flex: 1, minWidth: 0 }, children: [
        n.jsxs("span", { style: { display: "flex", gap: 6, alignItems: "center" }, children: [
          n.jsx("span", { style: { fontSize: 13, color: "#1d2939" }, children: title }),
          extra || null,
        ] }),
        desc ? n.jsx("span", { style: { display: "block", fontSize: 12, color: "#98a2b3", marginTop: 2 }, children: desc }) : null,
      ] }),
    ],
  }, key);
  let body = null;
  if (tab === "nodes") {
    body = cats.map((cat) => {
      const items = catalog.filter((item) => item.cat === cat && (!text || item.name.indexOf(text) >= 0 || (item.desc || "").indexOf(text) >= 0));
      if (!items.length) return null;
      return n.jsxs("div", { children: [
        n.jsx("div", { style: { fontSize: 12, color: "#98a2b3", padding: "8px 14px 2px" }, children: cat }),
        items.map((item) => row(item.kind, item.color, item.name, item.desc, () => pickCatalog(item))),
      ] }, cat);
    });
  } else if (tab === "tools") {
    const items = tools.filter((item) => !text || item.name.indexOf(text) >= 0 || (item.description || item.desc || "").indexOf(text) >= 0);
    body = items.length ? items.map((item) => row(item.id, item.color || "#3370ff", item.name, item.description || item.desc, () => addKind("tool", {
      title: item.name, desc: item.description || item.desc || "",
      config: liveTools && liveTools.length ? { toolId: item.id, args: {}, confirm: false } : undefined,
    }))) : n.jsx("p", { style: { color: "#98a2b3", padding: "12px 14px" }, children: "还没有工具" });
  } else if (tab === "start") {
    body = starts.filter((item) => !text || item.name.indexOf(text) >= 0).map((item) => row(item.kind, item.color, item.name, item.desc, () => {
      if (item.added) { setMsg("用户输入只能有一个"); return; }
      addKind(item.kind);
    }, item.kind === "start" ? n.jsx("span", { style: { fontSize: 11, color: item.added ? "#98a2b3" : "#155eef", background: "#eef4ff", borderRadius: 8, padding: "1px 6px" }, children: item.added ? "已添加" : item.badge }) : null));
  } else {
    body = n.jsx("p", { style: { color: "#98a2b3", padding: "18px 14px", lineHeight: 1.6 }, children: "还没有片段。节点、工具和开始方式在旁边的标签里。" });
  }
  return n.jsxs("div", {
    style: { position: "relative" },
    onMouseDown: (event) => event.stopPropagation(),
    children: [
      n.jsxs("div", {
        style: { width: 48, padding: 6, borderRadius: 16, background: "#fff", boxShadow: "0 8px 24px rgba(16,24,40,.08)", border: "1px solid #f2f4f7", display: "flex", flexDirection: "column", alignItems: "center", gap: 2 },
        children: [
          button("添加", "plus", open, () => { setOpen(!open); setMsg(""); }),
          button("便签", "note", composer === "note", () => { setComposer(composer === "note" ? "" : "note"); setDraft(""); }),
          n.jsx("div", { style: { width: 16, height: 1, background: "#eaecf0", margin: "4px 0" } }),
          button("指针", "pointer", hand === false, () => setHand(false)),
          button("手型", "hand", hand !== false, () => setHand(true)),
          button("评论", "comment", composer === "comment", () => { setComposer(composer === "comment" ? "" : "comment"); setDraft(""); }),
          n.jsx("div", { style: { width: 16, height: 1, background: "#eaecf0", margin: "4px 0" } }),
          button("整理", "grid", false, () => {
            setMsg("");
            hubMutateFlow((flow) => {
              (flow.nodes || []).forEach((node, index) => {
                node.position = { x: 40 + (index % 4) * 300, y: 40 + Math.floor(index / 4) * 170 };
              });
            }).catch(tell);
          }),
          button("导出图片", "export", false, () => hubExportPng(nodes)),
        ],
      }),
      open ? n.jsxs("div", {
        style: { position: "absolute", left: 58, top: 0, width: 340, maxHeight: "min(680px, calc(100vh - 120px))", background: "#fff", borderRadius: 16, boxShadow: "0 12px 32px rgba(16,24,40,.12)", border: "1px solid #eaecf0", display: "flex", flexDirection: "column", overflow: "hidden", zIndex: 5 },
        children: [
          n.jsx("div", { style: { display: "flex", gap: 4, padding: "10px 12px 0" }, children: tabs.map((item) => n.jsx("button", {
            type: "button", onClick: () => setTab(item[0]),
            style: { border: 0, background: "transparent", padding: "8px 8px 10px", cursor: "pointer", fontSize: 14, color: tab === item[0] ? "#155eef" : "#667085", borderBottom: tab === item[0] ? "2px solid #155eef" : "2px solid transparent" },
            children: item[1],
          }, item[0])) }),
          n.jsx("input", {
            value: query, onChange: (event) => setQuery(event.target.value), placeholder: "搜索节点、工具、开始方式", "aria-label": "搜索",
            style: { margin: "10px 12px", border: "1px solid #d0d5dd", borderRadius: 10, padding: "8px 12px", fontSize: 13, outline: "none" },
          }),
          n.jsx("div", { style: { overflow: "auto", paddingBottom: 10 }, children: body }),
        ],
      }) : null,
      composer ? n.jsxs("form", {
        onSubmit: (event) => {
          event.preventDefault();
          const title = composer === "comment" ? "评论" : "便签";
          addKind("note", { title, text: draft.trim() });
          setComposer("");
          setDraft("");
        },
        style: { position: "absolute", left: 58, top: composer === "comment" ? 188 : 46, width: 240, background: "#fff", borderRadius: 12, boxShadow: "0 8px 24px rgba(16,24,40,.12)", border: "1px solid #eaecf0", padding: 10, zIndex: 6 },
        children: [
          n.jsx("div", { style: { fontSize: 13, marginBottom: 6 }, children: composer === "comment" ? "写一条评论" : "写一张便签" }),
          n.jsx("textarea", { value: draft, onChange: (event) => setDraft(event.target.value), "aria-label": composer === "comment" ? "评论" : "便签", style: { width: "100%", minHeight: 64, border: "1px solid #d0d5dd", borderRadius: 8, padding: 8, font: "inherit" } }),
          n.jsx("button", { className: "btn primary sm", type: "submit", style: { marginTop: 8 }, children: "放到画布上" }),
        ],
      }) : null,
      msg ? n.jsx("div", { style: { position: "absolute", left: 58, bottom: -8, width: 260, fontSize: 12, color: "#b42318", background: "#fff", borderRadius: 8, padding: "6px 8px", boxShadow: "0 4px 12px rgba(16,24,40,.08)" }, children: msg }) : null,
    ],
  });
}
window.HubCanvasRail = HubCanvasRail;

function hubFieldOptions(text) {
  return String(text || "").split(/[、,，\n]/).map((item) => item.trim()).filter(Boolean);
}

function hubEscapeRegExp(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hubDownstreamIds(flow, nodeId) {
  const outgoing = {};
  (flow.edges || []).forEach((edge) => {
    (outgoing[edge.source] || (outgoing[edge.source] = [])).push(edge.target);
  });
  const seen = {};
  const stack = (outgoing[nodeId] || []).slice();
  while (stack.length) {
    const current = stack.pop();
    if (!current || seen[current]) continue;
    seen[current] = true;
    (outgoing[current] || []).forEach((next) => stack.push(next));
  }
  return seen;
}

function hubFieldRefPattern(title, key) {
  return new RegExp("\\{\\{\\s*" + hubEscapeRegExp(title) + "\\s*\\.\\s*" + hubEscapeRegExp(key) + "\\s*\\}\\}");
}

function hubValueMentionsField(value, pattern) {
  if (typeof value === "string") return pattern.test(value);
  if (Array.isArray(value)) return value.some((item) => hubValueMentionsField(item, pattern));
  if (value && typeof value === "object") return Object.keys(value).some((name) => hubValueMentionsField(value[name], pattern));
  return false;
}

function hubStripField(value, pattern) {
  const globalPattern = new RegExp(pattern.source, "g");
  if (typeof value === "string") return value.replace(globalPattern, "");
  if (Array.isArray(value)) return value.map((item) => hubStripField(item, pattern));
  if (value && typeof value === "object") {
    const next = {};
    Object.keys(value).forEach((name) => { next[name] = hubStripField(value[name], pattern); });
    return next;
  }
  return value;
}

function hubStartFieldUsed(flow, nodeId, key) {
  const start = (flow.nodes || []).find((node) => node.id === nodeId);
  if (!start || !key) return false;
  const pattern = hubFieldRefPattern(start.title, key);
  const downstream = hubDownstreamIds(flow, nodeId);
  return (flow.nodes || []).some((node) => downstream[node.id] && hubValueMentionsField(node.config, pattern));
}

function hubClearStartFieldRefs(flow, nodeId, key) {
  const start = (flow.nodes || []).find((node) => node.id === nodeId);
  if (!start || !key) return 0;
  const pattern = hubFieldRefPattern(start.title, key);
  const downstream = hubDownstreamIds(flow, nodeId);
  let count = 0;
  (flow.nodes || []).forEach((node) => {
    if (!downstream[node.id] || !hubValueMentionsField(node.config, pattern)) return;
    node.config = hubStripField(node.config, pattern);
    count += 1;
  });
  return count;
}

function hubReplaceField(value, pattern, replacement) {
  const globalPattern = new RegExp(pattern.source, "g");
  if (typeof value === "string") return value.replace(globalPattern, replacement);
  if (Array.isArray(value)) return value.map((item) => hubReplaceField(item, pattern, replacement));
  if (value && typeof value === "object") {
    const next = {};
    Object.keys(value).forEach((name) => { next[name] = hubReplaceField(value[name], pattern, replacement); });
    return next;
  }
  return value;
}

function hubStartFieldRenames(fields, cleaned) {
  const kept = {};
  (cleaned || []).forEach((field) => { kept[field.key] = true; });
  const renames = [];
  const seen = {};
  (fields || []).forEach((field) => {
    const from = String(field.savedKey || "").trim();
    const to = String(field.key || "").trim();
    if (!from || !to || from === to || !kept[to] || seen[from]) return;
    seen[from] = true;
    renames.push({ from: from, to: to });
  });
  return renames;
}

function hubRenameStartFieldRefs(flow, nodeId, renames) {
  const start = (flow.nodes || []).find((node) => node.id === nodeId);
  const list = (renames || []).filter((item) => item && item.from && item.to && item.from !== item.to);
  if (!start || !list.length) return 0;
  const downstream = hubDownstreamIds(flow, nodeId);
  const steps = list.map((item, index) => ({
    pattern: hubFieldRefPattern(start.title, item.from),
    token: "\u0000HUBREF" + index + "\u0000",
    next: "{{" + start.title + "." + item.to + "}}",
  }));
  let count = 0;
  (flow.nodes || []).forEach((node) => {
    if (!downstream[node.id] || !steps.some((step) => hubValueMentionsField(node.config, step.pattern))) return;
    let config = node.config;
    steps.forEach((step) => { config = hubReplaceField(config, step.pattern, step.token); });
    steps.forEach((step) => { config = hubReplaceField(config, new RegExp(hubEscapeRegExp(step.token)), step.next); });
    node.config = config;
    count += 1;
  });
  return count;
}

function hubCleanStartFields(fields) {
  const cleaned = [];
  for (const field of fields) {
    const key = String(field.key || "").trim();
    const label = String(field.label || "").trim();
    if (!key && !label) continue;
    if (!/^[\w\u4e00-\u9fff]{1,30}$/.test(key) || key === "用户问题" || key === "上传文件" || key === "userinput.query" || key === "userinput.files") {
      return { error: "字段名只能用汉字、字母、数字和下划线，不能叫用户问题或上传文件", fields: [] };
    }
    if (/^\d/.test(key)) return { error: "字段名不能以数字开头", fields: [] };
    const options = hubFieldOptions(field.optionsText);
    if ((field.type === "select" || field.type === "multiselect") && !options.length) return { error: "「" + (label || key) + "」至少要一个选项", fields: [] };
    if ((field.type === "select" || field.type === "multiselect") && options.some((item, index) => options.indexOf(item) !== index)) return { error: "「" + (label || key) + "」的选项不能重复", fields: [] };
    let jsonSchema = null;
    if (field.type === "json_object" && String(field.schemaText || "").trim()) {
      try { jsonSchema = JSON.parse(field.schemaText); } catch (err) { return { error: "「" + (label || key) + "」的结构约束不是合法 JSON", fields: [] }; }
      if (!jsonSchema || Array.isArray(jsonSchema) || (jsonSchema.type && jsonSchema.type !== "object")) return { error: "「" + (label || key) + "」的结构约束必须是对象", fields: [] };
    }
    const maxCount = field.type === "file-list" ? Math.min(10, Math.max(1, Number(field.maxCount || 5) || 5)) : null;
    let maxLength = null;
    if (!field.type || field.type === "text" || field.type === "textarea") {
      const rawLimit = String(field.maxLength ?? "").trim();
      if (rawLimit) {
        const parsed = Number(rawLimit);
        const cap = field.type === "textarea" ? 10000 : 256;
        if (!Number.isInteger(parsed) || parsed < 1 || parsed > cap) {
          return { error: "「" + (label || key) + "」" + (field.type === "textarea" ? "多行最多 10000 个字" : "单行最多 256 个字"), fields: [] };
        }
        maxLength = parsed;
      }
    }
    let fallback = null;
    if (!field.type || field.type === "text" || field.type === "textarea" || field.type === "number" || field.type === "select") {
      const rawDefault = String(field.default ?? "").trim();
      if (rawDefault) {
        if (field.type === "number") {
          if (!/^-?\d+(\.\d+)?$/.test(rawDefault)) return { error: "「" + (label || key) + "」的默认值要是数字", fields: [] };
          fallback = rawDefault.includes(".") ? Number(rawDefault) : Number(rawDefault);
        } else if (field.type === "select" && options.indexOf(rawDefault) < 0) {
          return { error: "「" + (label || key) + "」的默认值要在选项里", fields: [] };
        } else if (maxLength && rawDefault.length > maxLength) {
          return { error: "「" + (label || key) + "」的默认值不能超过 " + maxLength + " 个字", fields: [] };
        } else {
          fallback = rawDefault;
        }
      }
    }
    let defaultChecked = null;
    if (field.type === "checkbox") {
      if (field.defaultChecked === true) defaultChecked = true;
      else if (field.defaultChecked === false) defaultChecked = false;
    }
    const extensions = (field.type === "file" || field.type === "file-list")
      ? hubFieldOptions(field.extensionsText).map((item) => item.replace(/^\./, "").toLowerCase()).filter((item, index, list) => item && list.indexOf(item) === index)
      : [];
    const fileTypes = (field.type === "file" || field.type === "file-list")
      ? ["image", "document", "audio", "video", "custom"].filter((item) => (field.fileTypes || []).indexOf(item) >= 0)
      : [];
    const uploadMethods = (field.type === "file" || field.type === "file-list")
      ? ["local_file", "remote_url"].filter((item) => (field.uploadMethods || []).indexOf(item) >= 0)
      : [];
    const hint = String(field.placeholder || "").replace(/\u0000/g, "").trim().slice(0, 60);
    const hidden = field.type !== "file" && field.type !== "file-list" && !!field.hidden && !field.required;
    cleaned.push({ key, label: label || key, type: field.type || "text", required: !!field.required, placeholder: hint, options, jsonSchema, maxCount, extensions, fileTypes, uploadMethods, defaultChecked, maxLength, default: fallback, hidden });
  }
  if (cleaned.some((item, index) => cleaned.findIndex((other) => other.key === item.key) !== index)) return { error: "字段名不能重复", fields: [] };
  if (cleaned.some((item, index) => cleaned.findIndex((other) => other.label === item.label) !== index)) return { error: "显示名不能重复", fields: [] };
  return { error: "", fields: cleaned };
}

function HubStartPanel({ node }) {
  const [error, setError] = k.useState("");
  const [info, setInfo] = k.useState(null);
  const [fields, setFields] = k.useState([]);
  const [allow, setAllow] = k.useState(false);
  const [schedule, setSchedule] = k.useState(null);
  const [hook, setHook] = k.useState(null);
  const [tick, setTick] = k.useState(0);
  const [pendingKey, setPendingKey] = k.useState("");
  k.useEffect(() => {
    let alive = true;
    setError("");
    const app = window.__hubFlowApp;
    if (!app) return undefined;
    hubApi("GET", "/apps/" + encodeURIComponent(app.id) + "/draft").then((loaded) => {
      if (!alive) return;
      const found = (((loaded.draft || {}).flow || {}).nodes || []).find((item) => item.id === node.id);
      if (!found) { setError("这一步还没写进已保存的流程"); return; }
      setInfo(found);
      setFields((found.config.fields || []).map((field) => ({
        ...field,
        savedKey: field.key,
        optionsText: (field.options || []).join("、"),
        extensionsText: (field.extensions || []).join("、"),
        schemaText: field.jsonSchema ? JSON.stringify(field.jsonSchema) : "",
      })));
      setAllow(!!found.config.allowUpload);
      setSchedule({ ...(found.config || {}) });
      setHook({ ...(found.config || {}) });
    }).catch((err) => { if (alive) setError(err.message || "读不到这一步"); });
    return () => { alive = false; };
  }, [node.id, tick]);
  if (!info) return n.jsx("p", { style: error ? { color: "#b42318" } : undefined, className: error ? "" : "faint", children: error || "正在读取…" });
  const save = (change) => {
    setError("");
    window.__hubUpdateNode(node.id, change).catch((err) => setError(err.message || "没有保存"));
  };
  const connect = (allowDelete = true) => n.jsxs("div", { style: { marginTop: 16 }, children: [
    n.jsx("div", { className: "faint", style: { marginBottom: 6 }, children: "连到" }),
    n.jsxs("select", {
      className: "select", value: "", "aria-label": "连到",
      onChange: (event) => { window.__hubConnectNode(node.id, event.target.value).catch((err) => setError(err.message || "没有连上")); event.target.value = ""; },
      children: [n.jsx("option", { value: "", children: "选择下一步" }), flowTargets(node.id).map((item) => n.jsx("option", { value: item.id, children: item.title }, item.id))],
    }),
    allowDelete ? n.jsx("button", { type: "button", className: "btn sm", style: { marginTop: 12 }, onClick: () => window.__hubDeleteNode(node.id).catch((err) => setError(err.message || "没有删掉")), children: "删除这一步" }) : null,
  ] });
  if (info.type === "start_placeholder") {
    const choices = [["start", "用户输入"], ["trigger_schedule", "定时触发"], ["trigger_webhook", "Webhook"]];
    return n.jsxs("div", { children: [
      n.jsx("p", { className: "faint", children: "先选一种开始方式，流程才能发布。" }),
      n.jsx("div", { style: { display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }, children: choices.map((item) => n.jsx("button", {
        type: "button", className: "btn", onClick: () => window.__hubUpdateNode(node.id, (current, flow) => {
          if (item[0] === "start" && (flow.nodes || []).some((other) => other.id !== current.id && other.type === "start")) throw new Error("用户输入只能有一个");
          hubReplacePlaceholder(flow, item[0], hubDefaultConfig(item[0]), HUB_ENTRY_TITLE[item[0]], current.id);
        }).then(() => setTick((value) => value + 1)).catch((err) => setError(err.message || "没有换成")),
        children: item[1],
      }, item[0])) }),
      error ? n.jsx("p", { style: { color: "#b42318" }, children: error }) : null,
    ] });
  }
  if (info.type === "trigger_schedule" && schedule) {
    const set = (key, value) => setSchedule({ ...schedule, [key]: value });
    return n.jsxs("div", { children: [
      n.jsx("p", { className: "faint", children: "到点由平台另开一次运行。这个节点只交出触发时间。" }),
      hubLine("方式", n.jsxs("select", { className: "select", value: schedule.mode || "visual", "aria-label": "方式", onChange: (event) => set("mode", event.target.value), children: [n.jsx("option", { value: "visual", children: "按天或按周" }), n.jsx("option", { value: "cron", children: "Cron" })] })),
      (schedule.mode || "visual") === "cron" ? hubLine("Cron", n.jsx("input", { className: "input", value: schedule.cronExpression || "", "aria-label": "Cron", onChange: (event) => set("cronExpression", event.target.value) })) : n.jsxs(n.Fragment, { children: [
        hubLine("频率", n.jsxs("select", { className: "select", value: schedule.frequency || "daily", "aria-label": "频率", onChange: (event) => set("frequency", event.target.value), children: [["hourly", "每小时"], ["daily", "每天"], ["weekly", "每周"], ["monthly", "每月"]].map((item) => n.jsx("option", { value: item[0], children: item[1] }, item[0])) })),
        (schedule.frequency === "hourly") ? hubLine("第几分", n.jsx("input", { className: "input", value: String(schedule.minute || 0), "aria-label": "分钟", onChange: (event) => set("minute", Number(event.target.value || 0)) })) : hubLine("时间", n.jsx("input", { className: "input", value: schedule.time || "09:00", "aria-label": "时间", onChange: (event) => set("time", event.target.value) })),
        schedule.frequency === "weekly" ? hubLine("星期", n.jsx("div", { children: ["日", "一", "二", "三", "四", "五", "六"].map((label, index) => n.jsxs("label", { style: { marginRight: 8 }, children: [n.jsx("input", { type: "checkbox", checked: (schedule.weekdays || []).indexOf(index) >= 0, onChange: (event) => {
          const days = (schedule.weekdays || []).filter((day) => day !== index);
          if (event.target.checked) days.push(index);
          set("weekdays", days.sort());
        } }), label] }, label)) })) : null,
        schedule.frequency === "monthly" ? hubLine("几号", n.jsx("input", { className: "input", value: String((schedule.monthDays || [1])[0]), "aria-label": "日期", onChange: (event) => set("monthDays", [Number(event.target.value || 1)]) })) : null,
      ] }),
      hubLine("时区", n.jsx("input", { className: "input", value: schedule.timezone || "Asia/Shanghai", "aria-label": "时区", onChange: (event) => set("timezone", event.target.value) })),
      n.jsx("button", { type: "button", className: "btn primary sm", style: { marginTop: 12 }, onClick: () => save((item) => { item.config = { ...schedule, minute: Number(schedule.minute || 0) }; }), children: "保存时间" }),
      connect(),
      error ? n.jsx("p", { style: { color: "#b42318", marginTop: 8 }, children: error }) : null,
    ] });
  }
  if (info.type === "trigger_webhook" && hook) {
    const set = (key, value) => setHook({ ...hook, [key]: value });
    const editor = (label, key) => n.jsxs("div", { style: { marginTop: 10 }, children: [
      n.jsx("div", { className: "faint", children: label }),
      (hook[key] || []).map((field, index) => n.jsxs("div", { className: "row", style: { gap: 6, marginTop: 6 }, children: [
        n.jsx("input", { className: "input sm grow", value: field.name || "", "aria-label": label + "名称", onChange: (event) => {
          const next = (hook[key] || []).slice(); next[index] = { ...field, name: event.target.value }; set(key, next);
        } }),
        n.jsxs("label", { style: { fontSize: 12 }, children: [n.jsx("input", { type: "checkbox", checked: !!field.required, onChange: (event) => {
          const next = (hook[key] || []).slice(); next[index] = { ...field, required: event.target.checked }; set(key, next);
        } }), "必填"] }),
      ] }, key + index)),
      n.jsx("button", { type: "button", className: "btn sm", style: { marginTop: 6 }, onClick: () => set(key, (hook[key] || []).concat([{ name: "", required: false }])), children: "加一个" }),
    ] });
    const url = (window.location.origin || "") + "/api/hooks/" + (hook.token || "");
    return n.jsxs("div", { children: [
      n.jsx("p", { className: "faint", children: hook.token ? "发布之后这个地址才会接收请求。" : "还没有钩子地址。" }),
      hook.token ? n.jsx("code", { style: { display: "block", fontSize: 12, wordBreak: "break-all", margin: "8px 0" }, children: url }) : null,
      hubLine("方法", n.jsxs("select", { className: "select", value: hook.method || "POST", "aria-label": "方法", onChange: (event) => set("method", event.target.value), children: ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"].map((item) => n.jsx("option", { value: item, children: item }, item)) })),
      hubLine("内容类型", n.jsxs("select", { className: "select", value: hook.contentType || "application/json", "aria-label": "内容类型", onChange: (event) => set("contentType", event.target.value), children: [n.jsx("option", { value: "application/json", children: "JSON" }), n.jsx("option", { value: "text/plain", children: "纯文本" })] })),
      editor("请求头", "headers"), editor("地址参数", "params"), editor("正文", "body"),
      hubLine("状态码", n.jsx("input", { className: "input", value: String(hook.statusCode || 200), "aria-label": "状态码", onChange: (event) => set("statusCode", Number(event.target.value || 200)) })),
      hubLine("回应正文", n.jsx("input", { className: "input", value: hook.responseBody || "", "aria-label": "回应正文", onChange: (event) => set("responseBody", event.target.value) })),
      n.jsx("button", { type: "button", className: "btn primary sm", style: { marginTop: 12 }, onClick: () => save((item) => {
        item.config = {
          ...hook,
          statusCode: Number(hook.statusCode || 200),
          headers: (hook.headers || []).filter((field) => field.name),
          params: (hook.params || []).filter((field) => field.name),
          body: (hook.body || []).filter((field) => field.name),
        };
      }), children: "保存钩子" }),
      connect(),
      error ? n.jsx("p", { style: { color: "#b42318", marginTop: 8 }, children: error }) : null,
    ] });
  }
  const addField = () => setFields(fields.concat([{ key: "", label: "", type: "text", required: false, optionsText: "" }]));
  const workflow = hubWorkflowCanvas(typeof window === "undefined" ? null : window.__hubFlowApp);
  return n.jsxs("div", { children: [
    n.jsx("p", { className: "faint", children: workflow ? "工作流不收对话里的用户问题。上传文件是旧版入口。" : "这里只声明要向人收什么。这一轮的话和文件由运行时填入。" }),
    workflow ? null : n.jsx("div", { className: "faint", style: { marginTop: 8 }, children: "用户问题 · String · userinput.query" }),
    n.jsxs("div", { className: "row", style: { marginTop: 8 }, children: [
      n.jsxs("span", { className: "grow", children: ["上传文件 · Array[File] · userinput.files", workflow ? n.jsx("span", { className: "tag", style: { marginLeft: 6 }, children: "旧版" }) : null] }),
      n.jsxs("label", { children: [n.jsx("input", { type: "checkbox", checked: allow, onChange: (event) => setAllow(event.target.checked) }), " 允许上传"] }),
    ] }),
    fields.map((field, index) => n.jsxs("div", { style: { borderTop: "1px solid #eaecf0", marginTop: 10, paddingTop: 10 }, children: [
      n.jsx("input", { className: "input sm", placeholder: "字段名", "aria-label": "字段名", value: field.key, onChange: (event) => { const next = fields.slice(); next[index] = { ...field, key: event.target.value }; setFields(next); } }),
      n.jsx("input", { className: "input sm", placeholder: "显示名", "aria-label": "显示名", value: field.label, style: { marginTop: 6 }, onChange: (event) => { const next = fields.slice(); next[index] = { ...field, label: event.target.value }; setFields(next); } }),
      n.jsxs("select", { className: "select sm", value: field.type || "text", "aria-label": "类型", style: { marginTop: 6 }, onChange: (event) => { const next = fields.slice(); next[index] = { ...field, type: event.target.value, maxCount: event.target.value === "file-list" ? (field.maxCount || 5) : null }; setFields(next); }, children: [["text", "单行"], ["textarea", "多行"], ["select", "单选"], ["multiselect", "多选"], ["number", "数字"], ["checkbox", "勾选"], ["file", "单个文件"], ["file-list", "文件列表"], ["json_object", "对象"]].map((item) => n.jsx("option", { value: item[0], children: item[1] }, item[0])) }),
      (field.type === "select" || field.type === "multiselect") ? n.jsx("input", { className: "input sm", placeholder: "选项用顿号分开", "aria-label": "选项", value: field.optionsText || "", style: { marginTop: 6 }, onChange: (event) => { const next = fields.slice(); next[index] = { ...field, optionsText: event.target.value }; setFields(next); } }) : null,
      field.type === "checkbox" ? n.jsxs("select", { className: "select sm", "aria-label": "默认勾选", value: field.defaultChecked === true ? "true" : field.defaultChecked === false ? "false" : "", style: { marginTop: 6 }, onChange: (event) => { const next = fields.slice(); const value = event.target.value; next[index] = { ...field, defaultChecked: value === "true" ? true : value === "false" ? false : null }; setFields(next); }, children: [n.jsx("option", { value: "", children: "不预设" }), n.jsx("option", { value: "false", children: "默认不勾选" }), n.jsx("option", { value: "true", children: "默认勾选" })] }) : null,
      (field.type === "file" || field.type === "file-list") ? n.jsxs("div", { style: { marginTop: 6, fontSize: 12 }, children: [
        n.jsx("span", { className: "faint", children: "文件类型" }),
        [["image", "图片"], ["document", "文档"], ["audio", "音频"], ["video", "视频"], ["custom", "其他"]].map((item) => n.jsxs("label", { style: { marginLeft: 8 }, children: [
          n.jsx("input", { type: "checkbox", checked: (field.fileTypes || []).indexOf(item[0]) >= 0, onChange: (event) => {
            const next = fields.slice();
            const chosen = (field.fileTypes || []).filter((name) => name !== item[0]);
            if (event.target.checked) chosen.push(item[0]);
            next[index] = { ...field, fileTypes: chosen };
            setFields(next);
          } }),
          item[1],
        ] }, item[0])),
      ] }) : null,
      (field.type === "file" || field.type === "file-list") ? n.jsxs("div", { style: { marginTop: 6, fontSize: 12 }, children: [
        n.jsx("span", { className: "faint", children: "上传方式" }),
        [["local_file", "本地上传"], ["remote_url", "远程地址"]].map((item) => n.jsxs("label", { style: { marginLeft: 8 }, children: [
          n.jsx("input", { type: "checkbox", checked: (field.uploadMethods || []).indexOf(item[0]) >= 0, onChange: (event) => {
            const next = fields.slice();
            const chosen = (field.uploadMethods || []).filter((name) => name !== item[0]);
            if (event.target.checked) chosen.push(item[0]);
            next[index] = { ...field, uploadMethods: chosen };
            setFields(next);
          } }),
          item[1],
        ] }, item[0])),
      ] }) : null,
      (field.type === "file" || field.type === "file-list") ? n.jsx("input", { className: "input sm", placeholder: "扩展名用顿号分开，留空不限", "aria-label": "允许的扩展名", value: field.extensionsText || "", style: { marginTop: 6 }, onChange: (event) => { const next = fields.slice(); next[index] = { ...field, extensionsText: event.target.value }; setFields(next); } }) : null,
      field.type === "file-list" ? n.jsx("input", { className: "input sm", type: "number", min: 1, max: 10, "aria-label": "最多几个文件", value: String(field.maxCount || 5), style: { marginTop: 6 }, onChange: (event) => { const next = fields.slice(); next[index] = { ...field, maxCount: Number(event.target.value || 5) }; setFields(next); } }) : null,
      field.type === "json_object" ? n.jsx("textarea", { className: "textarea", "aria-label": "结构约束", placeholder: "可选的 JSON 结构", value: field.schemaText || "", style: { marginTop: 6, minHeight: 64 }, onChange: (event) => { const next = fields.slice(); next[index] = { ...field, schemaText: event.target.value }; setFields(next); } }) : null,
      (!field.type || field.type === "text" || field.type === "textarea") ? n.jsx("input", { className: "input sm", type: "number", min: 1, max: field.type === "textarea" ? 10000 : 256, placeholder: "最多字数，留空不限", "aria-label": "最多字数", value: field.maxLength ?? "", style: { marginTop: 6 }, onChange: (event) => { const next = fields.slice(); const text = event.target.value; next[index] = { ...field, maxLength: text === "" ? null : Number(text) }; setFields(next); } }) : null,
      (!field.type || field.type === "text" || field.type === "textarea" || field.type === "number" || field.type === "select") ? n.jsx("input", { className: "input sm", placeholder: "默认值，留空不设", "aria-label": "默认值", value: field.default ?? "", style: { marginTop: 6 }, onChange: (event) => { const next = fields.slice(); next[index] = { ...field, default: event.target.value }; setFields(next); } }) : null,
      (!field.type || field.type === "text" || field.type === "textarea" || field.type === "number" || field.type === "select") ? n.jsx("input", { className: "input sm", placeholder: "输入提示，留空不显示", "aria-label": "输入提示", maxLength: 60, value: field.placeholder || "", style: { marginTop: 6 }, onChange: (event) => { const next = fields.slice(); next[index] = { ...field, placeholder: event.target.value }; setFields(next); } }) : null,
      n.jsxs("label", { style: { display: "block", marginTop: 6, fontSize: 12 }, children: [n.jsx("input", { type: "checkbox", checked: !!field.required, onChange: (event) => { const next = fields.slice(); next[index] = { ...field, required: event.target.checked, hidden: event.target.checked ? false : field.hidden }; setFields(next); } }), " 必填"] }),
      (field.type === "file" || field.type === "file-list") ? null : n.jsxs("label", { style: { display: "block", marginTop: 6, fontSize: 12 }, children: [n.jsx("input", { type: "checkbox", checked: !!field.hidden && !field.required, disabled: !!field.required, "aria-label": "隐藏并预填", onChange: (event) => { const next = fields.slice(); next[index] = { ...field, hidden: event.target.checked, required: false }; setFields(next); } }), " 隐藏并预填"] }),
      n.jsx("button", { type: "button", className: "btn sm", style: { marginTop: 6 }, onClick: () => {
        const key = String(field.savedKey || field.key || "").trim();
        const flow = window.__hubDraftFlow && window.__hubFlowApp && window.__hubDraftFlow[window.__hubFlowApp.id];
        if (key && flow && hubStartFieldUsed(flow, node.id, key)) { setPendingKey(key); return; }
        const remain = fields.filter((_, itemIndex) => itemIndex !== index);
        if (!key) { setFields(remain); setPendingKey(""); return; }
        const result = hubCleanStartFields(remain);
        if (result.error) { setError(result.error); return; }
        window.__hubUpdateNode(node.id, (item) => { item.config = { ...(item.config || {}), fields: result.fields, allowUpload: allow }; }).then(() => { setFields(remain); setPendingKey(""); }).catch((err) => setError(err.message || "没有删掉"));
      }, children: "删除这个字段" }),
    ] }, "field" + index)),
    n.jsxs("div", { className: "row", style: { gap: 8, marginTop: 12 }, children: [
      n.jsx("button", { type: "button", className: "btn sm", onClick: addField, children: "加一个字段" }),
      n.jsx("button", { type: "button", className: "btn primary sm", onClick: () => {
        const result = hubCleanStartFields(fields);
        if (result.error) { setError(result.error); return; }
        const renames = hubStartFieldRenames(fields, result.fields);
        window.__hubUpdateNode(node.id, (item, flow) => {
          hubRenameStartFieldRefs(flow, node.id, renames);
          item.config = { ...(item.config || {}), fields: result.fields, allowUpload: allow };
        }).then(() => setFields(fields.map((field) => ({ ...field, savedKey: String(field.key || "").trim() })))).catch((err) => setError(err.message || "没有保存"));
      }, children: "保存字段" }),
    ] }),
    pendingKey ? n.jsxs("div", { style: { marginTop: 12, padding: 10, borderRadius: 10, background: "#fffaeb", border: "1px solid #fedf89" }, children: [
      n.jsx("p", { style: { margin: 0 }, children: "「" + pendingKey + "」还在后面的步骤里用到。确认后会删掉这个字段，并清掉那些引用。" }),
      n.jsxs("div", { className: "row", style: { gap: 8, marginTop: 8 }, children: [
        n.jsx("button", { type: "button", className: "btn sm", onClick: () => setPendingKey(""), children: "取消" }),
        n.jsx("button", { type: "button", className: "btn primary sm", onClick: () => {
          const remain = fields.filter((field) => String(field.savedKey || field.key || "").trim() !== pendingKey);
          const result = hubCleanStartFields(remain);
          if (result.error) { setError(result.error); return; }
          const removed = pendingKey;
          window.__hubUpdateNode(node.id, (item, flow) => {
            hubClearStartFieldRefs(flow, node.id, removed);
            item.config = { ...(item.config || {}), fields: result.fields, allowUpload: allow };
          }).then(() => { setFields(remain); setPendingKey(""); }).catch((err) => setError(err.message || "没有删掉"));
        }, children: "确认删除" }),
      ] }),
    ] }) : null,
    connect(false),
    error ? n.jsx("p", { style: { color: "#b42318", marginTop: 8 }, children: error }) : null,
  ] });
}

function flowTargets(nodeId) {
  const flow = window.__hubDraftFlow && window.__hubFlowApp && window.__hubDraftFlow[window.__hubFlowApp.id];
  return ((flow && flow.nodes) || []).filter((item) => item.id !== nodeId && item.type !== "note" && item.type !== "start_placeholder");
}

function hubLine(label, control) {
  return n.jsxs("label", { style: { display: "block", marginTop: 10 }, children: [
    n.jsx("div", { className: "faint", style: { marginBottom: 4 }, children: label }),
    control,
  ] });
}

function HubNotePanel({ node }) {
  const [text, setText] = k.useState(((node.data || {}).lines || []).join("\n"));
  const [error, setError] = k.useState("");
  return n.jsxs("div", { children: [
    n.jsx("textarea", { className: "textarea", value: text, "aria-label": "便签", onChange: (event) => setText(event.target.value), style: { minHeight: 100 } }),
    n.jsx("button", { type: "button", className: "btn primary sm", style: { marginTop: 8 }, onClick: () => {
      window.__hubUpdateNode(node.id, (item) => { item.config = { text: text.slice(0, 500) }; }).catch((err) => setError(err.message || "没有保存"));
    }, children: "保存便签" }),
    error ? n.jsx("p", { style: { color: "#b42318" }, children: error }) : null,
  ] });
}
function hubUpstream(nodeId) {
  const flow = window.__hubDraftFlow && window.__hubFlowApp && window.__hubDraftFlow[window.__hubFlowApp.id];
  if (!flow) return [];
  const incoming = {};
  (flow.edges || []).forEach((edge) => {
    incoming[edge.target] = incoming[edge.target] || [];
    incoming[edge.target].push(edge.source);
  });
  const seen = {};
  const stack = [nodeId];
  const found = [];
  while (stack.length) {
    const current = stack.pop();
    (incoming[current] || []).forEach((source) => {
      if (seen[source]) return;
      seen[source] = true;
      stack.push(source);
      const node = (flow.nodes || []).find((item) => item.id === source);
      if (node && node.type !== "note" && node.type !== "start_placeholder") found.push(node);
    });
  }
  return found;
}

function hubNodeOutputs(node) {
  const config = node.config || {};
  if (node.type === "start") {
    const fields = (config.fields || []).map((field) => field.key);
    const workflow = hubWorkflowCanvas(typeof window === "undefined" ? null : window.__hubFlowApp);
    const query = workflow ? [] : ["用户问题", "userinput.query"];
    return query.concat(fields).concat(["上传文件", "userinput.files"]);
  }
  if (node.type === "form" || node.type === "extract") return (config.fields || []).map((field) => field.key);
  if (node.type === "trigger_webhook") {
    const names = ["headers", "params", "body"].flatMap((key) => (config[key] || []).map((field) => field.name));
    return names.concat(["原始请求"]);
  }
  if (node.type === "llm") {
    const extra = config.structuredOutputEnabled ? Object.keys((config.structuredSchema || {}).properties || {}) : [];
    return ["text", "reasoning_content", "usage"].concat(config.structuredOutputEnabled ? ["structured_output"] : []).concat(extra);
  }
  const known = {
    trigger_schedule: ["触发时间"], knowledge: ["引用内容", "引用数量"], doc_parse: ["文档内容", "文件名"],
    agent: ["text"], classify: ["分类"], rewrite: ["改写问题"], subapp: ["回答", "引用数量"],
    export: ["文件链接", "文件名", "文件格式", "文件编号"], choice: ["选择", "补充说明"], text_join: ["文本"], code: (config.outputs || ["结果"]),
    http: ["状态码", "响应正文"], list_op: ["结果", "条数", "第一项"],
    iteration: ["当前项", "索引", "结果", "总数", "已处理数"],
    loop: config.mode === "condition"
      ? ["执行次数", "轮次"].concat((config.variables || []).map((item) => item.key).filter(Boolean))
      : ["当前项", "当前项名称", "序号", "总数", "结果", "已处理数"],
    aggregator: (config.groups || []).map((group) => group.name), assigner: (config.assignments || []).map((item) => item.key),
    reply: [], branch: ["命中分支"], handoff: [], end: [],
  };
  return known[node.type] || ["结果"];
}

function hubSystemVarChoices(app) {
  const choices = [
    { value: "{{系统.当前日期}}", label: "系统 / 当前日期" },
    { value: "{{系统.当前时间}}", label: "系统 / 当前时间" },
    { value: "{{系统.用户名}}", label: "系统 / 用户名" },
    { value: "{{系统.用户编号}}", label: "系统 / 用户编号" },
    { value: "{{系统.应用编号}}", label: "系统 / 应用编号" },
    { value: "{{系统.流程编号}}", label: "系统 / 流程编号" },
    { value: "{{系统.运行编号}}", label: "系统 / 运行编号" },
    { value: "{{系统.时间戳}}", label: "系统 / 时间戳" },
  ];
  if (!app || app.type !== "workflow") {
    choices.push({ value: "{{系统.对话编号}}", label: "系统 / 对话编号" }, { value: "{{系统.对话轮次}}", label: "系统 / 对话轮次" });
  }
  return choices;
}

function hubStartOutputType(node, field) {
  if (field === "用户问题" || field === "userinput.query") return "String";
  if (field === "上传文件" || field === "userinput.files") return "Array[File]";
  const found = ((node.config || {}).fields || []).find((item) => item.key === field);
  const kind = found && found.type;
  if (kind === "number") return "Number";
  if (kind === "checkbox") return "Boolean";
  if (kind === "file") return "File";
  if (kind === "file-list") return "Array[File]";
  if (kind === "json_object") return "Object";
  return "String";
}

function hubVarChoices(nodeId) {
  const choices = [{ value: "{{上下文}}", label: "上下文" }];
  const flow = window.__hubDraftFlow && window.__hubFlowApp && window.__hubDraftFlow[window.__hubFlowApp.id];
  const current = flow && (flow.nodes || []).find((item) => item.id === nodeId);
  if (current && current.type === "iteration") {
    ["当前项", "索引"].forEach((field) => {
      choices.push({ value: "{{" + current.title + "." + field + "}}", label: current.title + " / " + field });
    });
  }
  if (current && current.type === "loop") {
    const loopFields = current.config && current.config.mode === "condition"
      ? ["执行次数", "轮次"].concat(((current.config.variables) || []).map((v) => v.key).filter(Boolean))
      : ["当前项", "当前项名称", "序号"];
    loopFields.forEach((field) => {
      choices.push({ value: "{{" + current.title + "." + field + "}}", label: current.title + " / " + field });
    });
  }
  hubUpstream(nodeId).forEach((node) => {
    hubNodeOutputs(node).forEach((field) => {
      if (!field) return;
      const type = node.type === "start" ? " · " + hubStartOutputType(node, field) : "";
      choices.push({ value: "{{" + node.title + "." + field + "}}", label: node.title + " / " + field + type });
    });
  });
  (((flow && flow.settings && flow.settings.variables) || []).filter((item) => item.valueType !== "llm")).forEach((item) => {
    choices.push({ value: "{{全局." + item.key + "}}", label: "全局 / " + (item.label || item.key) });
  });
  return choices.concat(hubSystemVarChoices(typeof window === "undefined" ? null : window.__hubFlowApp));
}

// 参数项不写死。选中模型后向 /models/{id}/parameter-rules 要这份模型自己的规则。
const HUB_LLM_PRESETS = [
  { id: "creative", label: "创意", config: { temperature: 0.8, top_p: 0.9, presence_penalty: 0.1, frequency_penalty: 0.1 } },
  { id: "balanced", label: "平衡", config: { temperature: 0.5, top_p: 0.85, presence_penalty: 0.2, frequency_penalty: 0.3 } },
  { id: "precise", label: "精确", config: { temperature: 0.2, top_p: 0.75, presence_penalty: 0.5, frequency_penalty: 0.5 } },
];

const HUB_SCHEMA_TYPES = ["string", "number", "integer", "boolean", "object", "array"];

function hubBlankSchema() {
  return { type: "object", properties: {}, required: [], additionalProperties: false };
}

function hubSwitch(on, toggle, label) {
  return n.jsx("button", {
    type: "button", role: "switch", "aria-checked": !!on, "aria-label": label, onClick: () => toggle(!on),
    className: on ? "dfy-switch is-on" : "dfy-switch",
    children: n.jsx("span", { className: "dfy-switch-knob" }),
  });
}

function hubEqualizer() {
  return n.jsxs("svg", { width: 16, height: 16, viewBox: "0 0 16 16", fill: "none", "aria-hidden": true, children: [
    n.jsx("path", { d: "M2.5 4h11M2.5 8h11M2.5 12h11", stroke: "currentColor", strokeWidth: "1.4", strokeLinecap: "round" }),
    n.jsx("circle", { cx: "5", cy: "4", r: "1.5", fill: "currentColor" }),
    n.jsx("circle", { cx: "11", cy: "8", r: "1.5", fill: "currentColor" }),
    n.jsx("circle", { cx: "7", cy: "12", r: "1.5", fill: "currentColor" }),
  ] });
}

function hubGlyph(path) {
  return n.jsx("svg", { width: 16, height: 16, viewBox: "0 0 16 16", fill: "none", "aria-hidden": true, children: path });
}

function hubReadParams(source) {
  if (source.completionParams && typeof source.completionParams === "object") return Object.assign({}, source.completionParams);
  const params = { temperature: source.temperature == null ? 0.7 : source.temperature };
  if (source.topP != null) params.top_p = source.topP;
  if (source.maxTokens != null) params.max_tokens = source.maxTokens;
  if (source.presencePenalty != null) params.presence_penalty = source.presencePenalty;
  if (source.frequencyPenalty != null) params.frequency_penalty = source.frequencyPenalty;
  if (source.stop && source.stop.length) params.stop = source.stop.slice();
  return params;
}

function hubParamStep(rule) {
  if (rule.type === "int") return 1;
  const precision = Number(rule.precision);
  if (Number.isFinite(precision) && precision >= 0) {
    const step = Math.pow(10, -precision);
    return step || 1;
  }
  return 0.01;
}

function hubCheckParams(params, rules) {
  if (!rules || !rules.length) return "";
  const known = {};
  rules.forEach((rule) => { known[rule.name] = rule; });
  for (const name of Object.keys(params)) {
    const rule = known[name];
    if (!rule) return "这个模型没有「" + name + "」";
    const value = params[name];
    if (rule.type === "float" || rule.type === "int") {
      const number = Number(value);
      const low = rule.min == null ? "不限" : rule.min;
      const high = rule.max == null ? "不限" : rule.max;
      if (!Number.isFinite(number) || (rule.min != null && number < rule.min) || (rule.max != null && number > rule.max)) return rule.label + "要在 " + low + " 到 " + high + " 之间";
    }
    if ((rule.type === "string" || rule.type === "text") && rule.options && rule.options.length && rule.options.indexOf(value) < 0) return rule.label + "不在可选范围内";
    if (rule.type === "boolean" && typeof value !== "boolean") return rule.label + "只能打开或关闭";
    if (rule.type === "tag" && (!Array.isArray(value) || value.length > 4 || value.some((item) => String(item).length > 40))) return "停止序列最多 4 个，每个不超过 40 个字";
  }
  return "";
}

function hubFieldsFromSchema(schema) {
  const properties = (schema && schema.properties) || {};
  const required = (schema && schema.required) || [];
  return Object.keys(properties).map((name) => ({
    name, type: properties[name].type || "string", description: properties[name].description || "",
    required: required.indexOf(name) >= 0,
    enumText: Array.isArray(properties[name].enum) ? properties[name].enum.join("、") : "",
    raw: properties[name],
  }));
}

function hubSchemaFromFields(fields) {
  const properties = {};
  const required = [];
  fields.forEach((field) => {
    const name = String(field.name || "").trim();
    if (!name) return;
    const body = { type: field.type || "string" };
    if (field.description) body.description = field.description;
    const enums = String(field.enumText || "").split(/[、,，]/).map((item) => item.trim()).filter(Boolean);
    if (enums.length) body.enum = enums;
    if (body.type === "object") body.properties = (field.raw && field.raw.properties) || {};
    if (body.type === "array") body.items = (field.raw && field.raw.items) || { type: "string" };
    properties[name] = body;
    if (field.required) required.push(name);
  });
  return { type: "object", properties, required, additionalProperties: false };
}

function hubCheckSchema(schema) {
  if (!schema || schema.type !== "object" || !schema.properties || typeof schema.properties !== "object" || Array.isArray(schema.properties)) return "结构化输出必须是一个对象，并且列出字段";
  const names = Object.keys(schema.properties);
  if (names.length > 20) return "结构化输出最多 20 个字段";
  const reserved = { text: 1, reasoning_content: 1, usage: 1, structured_output: 1 };
  for (const name of names) {
    if (!/^[\w\u4e00-\u9fff]{1,30}$/.test(name)) return "结构化字段名只能用汉字、字母、数字和下划线";
    if (reserved[name]) return "结构化字段不能叫 " + name;
    const field = schema.properties[name];
    if (!field || HUB_SCHEMA_TYPES.indexOf(field.type) < 0) return "字段「" + name + "」的类型不对";
  }
  if (JSON.stringify(schema).length > 8000) return "结构化输出的结构太长";
  return "";
}

function hubInferSchema(value) {
  if (value && value.type === "object" && value.properties) return value;
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("请粘贴一个 JSON 对象");
  const properties = {};
  const required = [];
  Object.keys(value).forEach((key) => {
    const item = value[key];
    let type = "string";
    if (typeof item === "number") type = Number.isInteger(item) ? "integer" : "number";
    else if (typeof item === "boolean") type = "boolean";
    else if (Array.isArray(item)) type = "array";
    else if (item && typeof item === "object") type = "object";
    properties[key] = { type: type };
    if (type === "object") properties[key].properties = {};
    if (type === "array") properties[key].items = { type: "string" };
    required.push(key);
  });
  return { type: "object", properties: properties, required: required, additionalProperties: false };
}

function HubStopInput({ items, onChange }) {
  const [text, setText] = k.useState("");
  const add = () => {
    const word = text.trim();
    if (!word || items.length >= 4) return;
    onChange(items.concat([word]));
    setText("");
  };
  return n.jsxs("div", { className: "dfy-tags", children: [
    items.map((item, index) => n.jsx("button", {
      type: "button", className: "dfy-tag", onClick: () => onChange(items.filter((_, at) => at !== index)), children: item + " ×",
    }, item + index)),
    n.jsx("input", {
      className: "dfy-tag-input", "aria-label": "停止序列", placeholder: "输入序列并按回车", value: text,
      onChange: (event) => setText(event.target.value),
      onKeyDown: (event) => { if (event.key === "Enter") { event.preventDefault(); add(); } },
    }),
  ] });
}

function hubBlankLlm() {
  return {
    modelSource: "direct", modelConfigId: "", modelVariable: "", params: { temperature: 0.7 },
    messages: [{ role: "system", edition: "basic", text: "", jinja2Text: "" }],
    jinjaVariables: [], contextOn: false, contextVar: "", memoryOn: false, windowOn: false, windowSize: "50",
    query: "{{开始.用户问题}}", visionOn: false, visionVar: "{{开始.上传文件}}", detail: "high",
    reasoningFormat: "tagged", structuredOn: false, schema: hubBlankSchema(),
  };
}

function hubReadLlm(config) {
  const form = hubBlankLlm();
  const source = config || {};
  form.modelSource = source.modelSource || "direct";
  form.modelConfigId = source.modelConfigId || "";
  form.modelVariable = source.modelVariable || "";
  form.params = hubReadParams(source);
  form.messages = (source.messages && source.messages.length ? source.messages : form.messages).map((item) => ({
    role: item.role || "user", edition: item.edition || "basic", text: item.text || "", jinja2Text: item.jinja2Text || "",
  }));
  form.jinjaVariables = (source.jinjaVariables || []).map((item) => ({ variable: item.variable || "", selector: item.selector || "" }));
  form.contextOn = !!(source.context && source.context.enabled);
  form.contextVar = (source.context && source.context.variable) || "";
  form.memoryOn = !!(source.memory && source.memory.enabled);
  form.windowOn = !!(source.memory && source.memory.windowEnabled);
  form.windowSize = String((source.memory && source.memory.windowSize) || 50);
  form.query = (source.memory && source.memory.query) || "{{开始.用户问题}}";
  form.visionOn = !!(source.vision && source.vision.enabled);
  form.visionVar = (source.vision && source.vision.variable) || "{{开始.上传文件}}";
  form.detail = (source.vision && source.vision.detail) || "high";
  form.reasoningFormat = source.reasoningFormat === "separated" ? "separated" : "tagged";
  form.structuredOn = !!source.structuredOutputEnabled;
  form.schema = source.structuredSchema && source.structuredSchema.type === "object" ? source.structuredSchema : hubBlankSchema();
  return form;
}

function HubLlmPanel({ node }) {
  const [error, setError] = k.useState("");
  const [models, setModels] = k.useState(window.__hubModels || []);
  const [globals, setGlobals] = k.useState([]);
  const [form, setForm] = k.useState(null);
  const [newVar, setNewVar] = k.useState("");
  const [settingsOpen, setSettingsOpen] = k.useState(false);
  const [popBox, setPopBox] = k.useState(null);
  const [modelOpen, setModelOpen] = k.useState(false);
  const [modelBox, setModelBox] = k.useState(null);
  const [contextOpen, setContextOpen] = k.useState(false);
  const [contextBox, setContextBox] = k.useState(null);
  const [outputOpen, setOutputOpen] = k.useState(false);
  const gearRef = k.useRef(null);
  const modelBtnRef = k.useRef(null);
  const contextBtnRef = k.useRef(null);
  const moreRef = k.useRef(null);
  const nextRef = k.useRef(null);
  const saveRef = k.useRef(null);
  const skipSave = k.useRef(true);
  const [tab, setTab] = k.useState("config");
  const [title, setTitle] = k.useState((node.data && node.data.title) || "LLM");
  const [desc, setDesc] = k.useState("");
  const [onError, setOnError] = k.useState("stop");
  const [moreOpen, setMoreOpen] = k.useState(false);
  const [moreBox, setMoreBox] = k.useState(null);
  const [nextOpen, setNextOpen] = k.useState(false);
  const [nextBox, setNextBox] = k.useState(null);
  const [varAt, setVarAt] = k.useState(-1);
  const [varBox, setVarBox] = k.useState(null);
  const [expanded, setExpanded] = k.useState({});
  const [draftParams, setDraftParams] = k.useState({});
  const [schemaOpen, setSchemaOpen] = k.useState(false);
  const [schemaView, setSchemaView] = k.useState("visualEditor");
  const [draftFields, setDraftFields] = k.useState([]);
  const [schemaText, setSchemaText] = k.useState("");
  const [importOn, setImportOn] = k.useState(false);
  const [importText, setImportText] = k.useState("");
  const [paramSpec, setParamSpec] = k.useState(null);
  k.useEffect(() => {
    let alive = true;
    const app = window.__hubFlowApp;
    if (!app) return undefined;
    Promise.all([hubApi("GET", "/apps/" + encodeURIComponent(app.id) + "/draft"), hubModels()]).then(([loaded, list]) => {
      if (!alive) return;
      const flow = (loaded.draft || {}).flow || {};
      const found = (flow.nodes || []).find((item) => item.id === node.id);
      if (!found) { setError("这一步还没写进已保存的流程"); return; }
      window.__hubDraftFlow = window.__hubDraftFlow || {};
      window.__hubDraftFlow[app.id] = flow;
      setModels(list);
      setGlobals(((flow.settings || {}).variables || []).filter((item) => item.valueType === "llm"));
      setTitle(found.title || (node.data && node.data.title) || "LLM");
      setDesc(found.desc || "");
      setOnError(found.onError === "retry" ? "retry" : "stop");
      setForm(hubReadLlm(found.config));
    }).catch((err) => { if (alive) setError(err.message || "读不到这一步"); });
    return () => { alive = false; };
  }, [node.id]);
  const watchedModel = form && form.modelSource !== "variable" ? form.modelConfigId : "";
  k.useEffect(() => {
    if (!watchedModel) { setParamSpec(null); return undefined; }
    let alive = true;
    setParamSpec(null);
    hubApi("GET", "/models/" + encodeURIComponent(watchedModel) + "/parameter-rules").then((data) => {
      if (!alive) return;
      const spec = data || { rules: [], preset: false };
      setParamSpec(spec);
      const names = {};
      (spec.rules || []).forEach((rule) => { names[rule.name] = true; });
      setForm((current) => {
        if (!current || current.modelConfigId !== watchedModel) return current;
        const next = {};
        Object.keys(current.params || {}).forEach((key) => { if (names[key]) next[key] = current.params[key]; });
        return JSON.stringify(next) === JSON.stringify(current.params) ? current : { ...current, params: next };
      });
    }).catch((err) => { if (alive) setParamSpec({ rules: [], preset: false, error: err.message || "读不到这个模型的参数" }); });
    return () => { alive = false; };
  }, [watchedModel]);
  k.useEffect(() => { skipSave.current = true; }, [node.id]);
  k.useEffect(() => {
    if (!form) return undefined;
    if (skipSave.current) { skipSave.current = false; return undefined; }
    const timer = setTimeout(() => { if (saveRef.current) saveRef.current(); }, 400);
    return () => clearTimeout(timer);
  }, [form]);
  if (!form) return n.jsx("p", { className: error ? "" : "faint", style: error ? { color: "#b42318" } : undefined, children: error || "正在读取…" });
  const set = (key, value) => setForm({ ...form, [key]: value });
  const choices = hubVarChoices(node.id).filter((item) => item.value !== "{{上下文}}");
  const insertChoices = hubVarChoices(node.id);
  const insert = (index, value) => {
    if (!value) return;
    const next = form.messages.slice();
    const message = next[index];
    const key = message.edition === "jinja2" ? "jinja2Text" : "text";
    next[index] = { ...message, [key]: (message[key] || "") + value };
    set("messages", next);
  };
  const selected = models.find((item) => item.id === form.modelConfigId);
  const mentionsContext = form.messages.some((item) => item.edition !== "jinja2" && String(item.text || "").indexOf("{{上下文}}") >= 0) || (form.memoryOn && String(form.query || "").indexOf("{{上下文}}") >= 0);
  const setParam = (name, value) => {
    const next = Object.assign({}, form.params);
    if (value === undefined) delete next[name];
    else next[name] = value;
    set("params", next);
  };
  const shownParam = (rule) => (rule.name in form.params ? form.params[rule.name] : (rule.name in draftParams ? draftParams[rule.name] : rule.default));
  const editParam = (rule, value) => {
    if (rule.required || rule.name in form.params || rule.name === "stop") setParam(rule.name, value);
    else setDraftParams(Object.assign({}, draftParams, { [rule.name]: value }));
  };
  const toggleParam = (rule, on) => {
    if (!on) {
      setDraftParams(Object.assign({}, draftParams, { [rule.name]: form.params[rule.name] }));
      setParam(rule.name, undefined);
      return;
    }
    setParam(rule.name, rule.name in draftParams ? draftParams[rule.name] : rule.default);
  };
  const save = () => {
    setError("");
    const paramError = hubCheckParams(form.params, paramSpec && paramSpec.rules);
    if (paramError) { setError(paramError); return; }
    const messages = form.messages.map((item) => ({
      role: item.role, edition: item.edition, text: item.text || "", jinja2Text: item.jinja2Text || "",
    })).filter((item) => (item.edition === "jinja2" ? item.jinja2Text : item.text).trim() || item.role === "system");
    if (!messages.length) messages.push({ role: "system", edition: "basic", text: "", jinja2Text: "" });
    const schema = form.schema && form.schema.type === "object" ? form.schema : hubBlankSchema();
    if (form.structuredOn) {
      const schemaError = hubCheckSchema(schema);
      if (schemaError && Object.keys(schema.properties || {}).length) { setError(schemaError); return; }
    }
    const params = Object.assign({}, form.params);
    if (!params.stop || !params.stop.length) delete params.stop;
    const config = {
      modelSource: form.modelSource, modelConfigId: form.modelConfigId || null, modelVariable: form.modelVariable || "",
      completionParams: params, messages, jinjaVariables: form.jinjaVariables.filter((item) => item.variable),
      context: { enabled: form.contextOn, variable: form.contextVar || "" },
      memory: { enabled: form.memoryOn, windowEnabled: form.windowOn, windowSize: Math.min(100, Math.max(1, Number(form.windowSize) || 50)), query: form.query || "{{开始.用户问题}}" },
      vision: { enabled: form.visionOn, variable: form.visionVar || "{{开始.上传文件}}", detail: form.detail || "high" },
      reasoningFormat: form.reasoningFormat === "separated" ? "separated" : "tagged",
      structuredOutputEnabled: form.structuredOn,
      structuredSchema: schema,
    };
    window.__hubUpdateNode(node.id, (item, flow) => {
      if (form.modelSource === "variable" && newVar.trim() && form.modelConfigId) {
        flow.settings = flow.settings || { variables: [] };
        flow.settings.variables = flow.settings.variables || [];
        if (flow.settings.variables.some((variable) => variable.key === newVar.trim())) throw new Error("已经有同名的全局变量");
        flow.settings.variables.push({ key: newVar.trim(), label: newVar.trim(), valueType: "llm", defaultValue: form.modelConfigId });
        config.modelVariable = newVar.trim();
        config.modelConfigId = null;
      }
      item.config = config;
    }).then(() => setNewVar("")).catch((err) => setError(err.message || "没有保存"));
  };
  saveRef.current = save;
  const varSelect = (index) => n.jsxs("select", {
    className: "dfy-select dfy-select-ghost", "aria-label": "插入变量", value: "",
    onChange: (event) => { insert(index, event.target.value); event.target.value = ""; },
    children: [n.jsx("option", { value: "", children: "插入变量" })].concat(insertChoices.map((item) => n.jsx("option", { value: item.value, children: item.label }, item.value + index))),
  });
  const openSchema = () => {
    const schema = form.schema && form.schema.type === "object" ? form.schema : hubBlankSchema();
    setDraftFields(hubFieldsFromSchema(schema));
    setSchemaText(JSON.stringify(schema, null, 2));
    setSchemaView("visualEditor");
    setImportOn(false);
    setImportText("");
    setError("");
    setSchemaOpen(true);
  };
  const switchSchemaView = (nextView) => {
    if (nextView === schemaView) return;
    if (schemaView === "visualEditor") {
      setSchemaText(JSON.stringify(hubSchemaFromFields(draftFields), null, 2));
      setSchemaView(nextView);
      setError("");
      return;
    }
    try {
      const parsed = JSON.parse(schemaText);
      const problem = hubCheckSchema(parsed);
      if (problem) { setError(problem); return; }
      setDraftFields(hubFieldsFromSchema(parsed));
      setSchemaView(nextView);
      setError("");
    } catch (err) {
      setError("JSON Schema 不是合法的 JSON");
    }
  };
  const applySchema = () => {
    let schema;
    if (schemaView === "jsonSchema") {
      try { schema = JSON.parse(schemaText); }
      catch (err) { setError("JSON Schema 不是合法的 JSON"); return; }
    } else schema = hubSchemaFromFields(draftFields);
    const problem = hubCheckSchema(schema);
    if (problem && Object.keys(schema.properties || {}).length) { setError(problem); return; }
    set("schema", schema);
    setSchemaOpen(false);
    setError("");
  };
  const applyImport = () => {
    try {
      const schema = hubInferSchema(JSON.parse(importText));
      const problem = hubCheckSchema(schema);
      if (problem) { setError(problem); return; }
      setDraftFields(hubFieldsFromSchema(schema));
      setSchemaText(JSON.stringify(schema, null, 2));
      setImportOn(false);
      setError("");
    } catch (err) {
      setError(err.message || "JSON 读不出来");
    }
  };
  const schemaNames = Object.keys((form.schema && form.schema.properties) || {});
  const gearDisabled = form.modelSource === "variable" || !form.modelConfigId;
  const rules = (paramSpec && paramSpec.rules) || [];
  const tip = (text) => (text ? n.jsx("span", { className: "dfy-tip", tabIndex: 0, "data-tip": text, "aria-label": text, children: "i" }) : null);
  const field = (title, body, ops, required, hint) => n.jsxs("section", { className: "dfy-field", children: [
    n.jsxs("div", { className: "dfy-field-head", children: [
      n.jsxs("div", { className: "dfy-title", children: [title, required ? n.jsx("span", { className: "dfy-req", children: "*" }) : null, hint || null] }),
      ops || null,
    ] }),
    body ? n.jsx("div", { className: "dfy-field-body", children: body }) : null,
  ] });
  const applyPreset = (id) => {
    const preset = HUB_LLM_PRESETS.find((item) => item.id === id);
    if (!preset) return;
    const names = {};
    rules.forEach((rule) => { names[rule.name] = true; });
    const config = {};
    Object.keys(preset.config).forEach((key) => { if (names[key]) config[key] = preset.config[key]; });
    set("params", Object.assign({}, form.params, config));
  };
  const openGear = () => {
    if (gearDisabled) return;
    if (settingsOpen) { setSettingsOpen(false); return; }
    const gear = gearRef.current;
    const panel = gear && gear.closest ? gear.closest(".dfy") : null;
    const anchor = panel ? panel.getBoundingClientRect() : (gear ? gear.getBoundingClientRect() : { left: 420, top: 80 });
    const width = Math.max(280, Math.min(387, anchor.left - 16));
    setPopBox({
      left: Math.max(8, anchor.left - width - 8),
      top: Math.max(8, Math.min(anchor.top, window.innerHeight - 420)),
      width: width,
    });
    setSettingsOpen(true);
  };
  const paramControl = (rule, value) => {
    const shown = value == null ? "" : value;
    if (rule.type === "tag") return n.jsx(HubStopInput, { items: Array.isArray(value) ? value : [], onChange: (items) => setParam("stop", items) });
    if (rule.type === "boolean") return n.jsxs("div", { className: "dfy-bool", children: [["true", true, "True"], ["false", false, "False"]].map((item) => n.jsxs("label", { children: [
      n.jsx("input", { className: "dfy-radio", type: "radio", name: "param-" + rule.name, checked: value === item[1], onChange: () => editParam(rule, item[1]) }), item[2],
    ] }, item[0])) });
    if (rule.options && rule.options.length) return n.jsxs("select", { className: "dfy-select", "aria-label": rule.label, value: shown, onChange: (event) => editParam(rule, event.target.value), children: rule.options.map((option) => n.jsx("option", { value: option, children: option }, option)) });
    if (rule.type === "text") return n.jsx("textarea", { className: "dfy-text", "aria-label": rule.label, value: shown, onChange: (event) => editParam(rule, event.target.value) });
    if (rule.type === "string") return n.jsx("input", { className: "dfy-num", style: { width: 150, marginLeft: 0 }, "aria-label": rule.label, value: shown, onChange: (event) => editParam(rule, event.target.value) });
    const step = hubParamStep(rule);
    const numeric = value == null || value === "" ? (rule.default == null ? (rule.min == null ? 0 : rule.min) : rule.default) : value;
    const writeNumber = (raw) => {
      const number = Number(raw);
      if (!Number.isFinite(number)) return;
      editParam(rule, rule.type === "int" ? Math.round(number) : number);
    };
    if (rule.min == null || rule.max == null) return n.jsx("input", { className: "dfy-num", type: "number", "aria-label": rule.label, step: step, value: numeric, onChange: (event) => writeNumber(event.target.value) });
    const span = Number(rule.max) - Number(rule.min);
    const pct = span ? Math.max(0, Math.min(100, ((Number(numeric) - Number(rule.min)) / span) * 100)) : 0;
    return n.jsxs("div", { className: "dfy-slide", children: [
      n.jsx("input", { className: "dfy-range", type: "range", "aria-label": rule.label + "滑杆", min: rule.min, max: rule.max, step: step, value: numeric, style: { "--pct": pct + "%" }, onChange: (event) => writeNumber(event.target.value) }),
      n.jsx("input", { className: "dfy-num", type: "number", "aria-label": rule.label, min: rule.min, max: rule.max, step: step, value: numeric, onChange: (event) => writeNumber(event.target.value) }),
    ] });
  };
  const closeMenus = () => {
    setModelOpen(false);
    setContextOpen(false);
    setMoreOpen(false);
    setNextOpen(false);
    setVarAt(-1);
  };
  const place = (ref, width) => {
    const rect = ref && ref.current ? ref.current.getBoundingClientRect() : { left: 16, bottom: 80, width: 240 };
    const w = width || Math.max(220, rect.width);
    return {
      left: Math.max(8, Math.min(rect.left, window.innerWidth - w - 8)),
      top: Math.min(rect.bottom + 4, window.innerHeight - 280),
      width: w,
    };
  };
  const menu = (open, box, children) => (open ? n.jsxs(n.Fragment, { children: [
    n.jsx("button", { type: "button", className: "dfy-mask", "aria-label": "关闭菜单", onClick: closeMenus }),
    n.jsx("div", { className: "dfy-menu", role: "listbox", style: box || { left: 16, top: 80, width: 240 }, children }),
  ] }) : null);
  const commitTitle = () => {
    const value = title.trim() || "LLM";
    setTitle(value);
    if (window.__hubPatchCanvas) window.__hubPatchCanvas(node.id, { title: value });
    window.__hubUpdateNode(node.id, (item) => { item.title = value; }).catch((err) => setError(err.message || "没有保存"));
  };
  const commitDesc = () => {
    window.__hubUpdateNode(node.id, (item) => { item.desc = desc.slice(0, 100); }).catch((err) => setError(err.message || "没有保存"));
  };
  const setRetry = (on) => {
    const next = on ? "retry" : "stop";
    setOnError(next);
    window.__hubUpdateNode(node.id, (item) => { item.onError = next; }).catch((err) => setError(err.message || "没有保存"));
  };
  const draft = window.__hubDraftFlow && window.__hubFlowApp && window.__hubDraftFlow[window.__hubFlowApp.id];
  const nextNodes = ((draft && draft.edges) || []).filter((edge) => edge.source === node.id).map((edge) => (draft.nodes || []).find((item) => item.id === edge.target)).filter(Boolean);
  const promptText = (message) => (message.edition === "jinja2" ? message.jinja2Text : message.text) || "";
  const writeMessage = (index, patch) => {
    const next = form.messages.slice();
    next[index] = Object.assign({}, form.messages[index], patch);
    set("messages", next);
  };
  const modelName = selected ? selected.displayName : "";
  const modelBar = form.modelSource === "variable"
    ? n.jsxs("button", {
      ref: modelBtnRef, type: "button", className: "dfy-model-main" + (form.modelVariable ? "" : " is-empty"),
      "aria-label": "模型变量", "aria-expanded": modelOpen,
      onClick: () => {
        if (modelOpen) { setModelOpen(false); return; }
        closeMenus();
        setModelBox(place(modelBtnRef));
        setModelOpen(true);
      },
      children: [
        n.jsx("span", { className: "dfy-varx", children: "{x}" }),
        n.jsx("span", { className: "name", children: form.modelVariable || "设置变量值" }),
      ],
    })
    : n.jsxs("button", {
      ref: modelBtnRef, type: "button", className: "dfy-model-main" + (modelName ? "" : " is-empty"),
      "aria-label": modelName || "选择模型", "aria-expanded": modelOpen,
      onClick: () => {
        if (modelOpen) { setModelOpen(false); return; }
        closeMenus();
        setModelBox(place(modelBtnRef));
        setModelOpen(true);
        hubModels().then((list) => setModels(list || []));
      },
      children: [
        n.jsx("span", { className: "dfy-mark", children: (modelName || "模").slice(0, 1).toUpperCase() }),
        n.jsx("span", { className: "name", children: modelName || "选择模型" }),
        modelName ? n.jsx("span", { className: "dfy-badge", children: "CHAT" }) : null,
      ],
    });
  return n.jsxs("div", { className: "dfy", children: [
    n.jsxs("div", { className: "dfy-head", children: [
      n.jsx("span", { className: "dfy-llm-icon", children: hubGlyph(n.jsx("path", { d: "M8 2.2l1.1 3.2L12.4 6.5 9.1 7.6 8 10.8 6.9 7.6 3.6 6.5l3.3-1.1z", fill: "currentColor" })) }),
      n.jsx("input", { className: "dfy-title-input", "aria-label": "节点名称", value: title, onChange: (event) => setTitle(event.target.value), onBlur: commitTitle }),
      n.jsx("button", { type: "button", className: "dfy-head-btn", "aria-label": "运行", onClick: () => window.__hubTryStep && window.__hubTryStep(node), children: hubGlyph(n.jsx("path", { d: "M5.2 3.2v9.6L13 8z", fill: "currentColor" })) }),
      n.jsx("button", {
        ref: moreRef, type: "button", className: "dfy-head-btn", "aria-label": "更多", "aria-expanded": moreOpen,
        onClick: () => {
          if (moreOpen) { setMoreOpen(false); return; }
          closeMenus();
          setMoreBox(place(moreRef, 160));
          setMoreOpen(true);
        },
        children: hubGlyph(n.jsxs("g", { children: [
          n.jsx("circle", { cx: "4", cy: "8", r: "1.1", fill: "currentColor" }),
          n.jsx("circle", { cx: "8", cy: "8", r: "1.1", fill: "currentColor" }),
          n.jsx("circle", { cx: "12", cy: "8", r: "1.1", fill: "currentColor" }),
        ] })),
      }),
      n.jsx("button", { type: "button", className: "dfy-head-btn", "aria-label": "关闭", onClick: () => window.__hubClearSelection && window.__hubClearSelection(), children: hubGlyph(n.jsx("path", { d: "M4 4l8 8M12 4L4 12", stroke: "currentColor", strokeWidth: "1.4", strokeLinecap: "round" })) }),
    ] }),
    n.jsxs("label", { className: "dfy-desc", children: [
      n.jsx("span", { children: "描述" }),
      n.jsx("input", { "aria-label": "描述", placeholder: "添加描述…", value: desc, onChange: (event) => setDesc(event.target.value), onBlur: commitDesc }),
    ] }),
    n.jsxs("div", { className: "dfy-tabs-line", children: [
      n.jsx("button", { type: "button", className: tab === "config" ? "dfy-tab is-on" : "dfy-tab", onClick: () => setTab("config"), children: "设置" }),
      n.jsx("button", { type: "button", className: tab === "last" ? "dfy-tab is-on" : "dfy-tab", onClick: () => setTab("last"), children: "上次运行" }),
    ] }),
    tab === "last" ? (window.__hubLastRunView ? n.jsx(window.__hubLastRunView, { node }) : n.jsxs("div", { className: "dfy-last", children: [
      n.jsx("p", { children: "还没有运行过这一步。" }),
      n.jsx("button", { type: "button", className: "dfy-add", onClick: () => window.__hubTryStep && window.__hubTryStep(node), children: "试这一步" }),
    ] })) : n.jsxs("div", { className: "dfy-body", children: [
      field("模型", n.jsxs("div", { className: "dfy-model", children: [
        modelBar,
        n.jsx("button", {
          ref: gearRef, type: "button", className: "dfy-gear", "aria-label": "模型设置", "aria-expanded": settingsOpen && !gearDisabled, disabled: gearDisabled,
          title: "模型设置", onClick: openGear, children: hubEqualizer(),
        }),
      ] }), n.jsxs("div", { className: "dfy-modes", children: [
        n.jsx("button", {
          type: "button", className: "dfy-mode" + (form.modelSource === "variable" ? " is-on" : ""), "aria-label": "改用变量", "aria-pressed": form.modelSource === "variable",
          onClick: () => set("modelSource", "variable"), children: "{x}",
        }),
        n.jsx("button", {
          type: "button", className: "dfy-mode" + (form.modelSource === "variable" ? "" : " is-on"), "aria-label": "改回固定模型", "aria-pressed": form.modelSource !== "variable",
          onClick: () => set("modelSource", "direct"), children: hubGlyph(n.jsx("path", { d: "M9.2 2.8l3 3L5.8 12.2 2.8 13.2l1-3z", stroke: "currentColor", strokeWidth: "1.2", strokeLinejoin: "round" })),
        }),
      ] }), true),
      form.modelSource === "variable" ? n.jsx("input", { className: "dfy-input", placeholder: "新变量名", "aria-label": "新变量名", value: newVar, onChange: (event) => setNewVar(event.target.value) }) : null,
      field("上下文", n.jsxs("div", { children: [
        n.jsxs("button", {
          ref: contextBtnRef, type: "button", className: "dfy-varpick" + (form.contextOn && form.contextVar ? " has" : ""),
          "aria-label": "上下文", "aria-expanded": contextOpen,
          onClick: () => {
            if (contextOpen) { setContextOpen(false); return; }
            closeMenus();
            setContextBox(place(contextBtnRef));
            setContextOpen(true);
          },
          children: [
            n.jsx("span", { className: "dfy-varx", children: "{x}" }),
            n.jsx("span", { children: form.contextOn && form.contextVar ? form.contextVar : "设置变量值" }),
          ],
        }),
        form.contextOn && !mentionsContext ? n.jsx("p", { className: "dfy-warn", children: "要启用上下文功能，请在提示中填写 {{上下文}}。" }) : null,
      ] }), null, false, tip("把检索到的内容填进提示词里的上下文变量。")),
      n.jsxs("div", { children: [
        form.messages.map((message, index) => {
          const text = promptText(message);
          return n.jsxs("div", { className: "dfy-prompt" + (expanded[index] ? " is-open" : ""), children: [
            n.jsxs("div", { className: "dfy-prompt-bar", children: [
              n.jsxs("select", { className: "dfy-role", "aria-label": "角色", value: message.role, onChange: (event) => writeMessage(index, { role: event.target.value }), children: [["system", "SYSTEM"], ["user", "USER"], ["assistant", "ASSISTANT"]].map((item) => n.jsx("option", { value: item[0], children: item[1] }, item[0])) }),
              tip(message.role === "system" ? "系统提示词，用来规定模型的身份和边界。" : "这条消息发给模型的角色。"),
              n.jsx("span", { className: "dfy-prompt-gap" }),
              n.jsx("span", { className: "dfy-count", children: String(text.length) }),
              n.jsxs("span", { className: "dfy-jinja", children: [
                "Jinja",
                hubSwitch(message.edition === "jinja2", (on) => writeMessage(index, { edition: on ? "jinja2" : "basic" }), "Jinja"),
              ] }),
              n.jsx("button", {
                type: "button", className: "dfy-tool", "aria-label": "插入变量",
                onClick: (event) => {
                  if (varAt === index) { setVarAt(-1); return; }
                  closeMenus();
                  const rect = event.currentTarget.getBoundingClientRect();
                  setVarBox({ left: Math.max(8, rect.right - 220), top: Math.min(rect.bottom + 4, window.innerHeight - 280), width: 220 });
                  setVarAt(index);
                },
                children: "{x}",
              }),
              n.jsx("button", { type: "button", className: "dfy-tool", "aria-label": "复制", onClick: () => { if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {}); }, children: hubGlyph(n.jsxs("g", { children: [
                n.jsx("rect", { x: "5.5", y: "5.5", width: "8", height: "8", rx: "1.4", stroke: "currentColor", strokeWidth: "1.2" }),
                n.jsx("path", { d: "M4 10.5V3.8A1.3 1.3 0 0 1 5.3 2.5H10", stroke: "currentColor", strokeWidth: "1.2", strokeLinecap: "round" }),
              ] })) }),
              n.jsx("button", { type: "button", className: "dfy-tool", "aria-label": expanded[index] ? "收起" : "展开", onClick: () => setExpanded(Object.assign({}, expanded, { [index]: !expanded[index] })), children: hubGlyph(n.jsx("path", { d: "M6 2.5H2.5V6M10 2.5h3.5V6M6 13.5H2.5V10M10 13.5h3.5V10", stroke: "currentColor", strokeWidth: "1.2", strokeLinecap: "round", strokeLinejoin: "round" })) }),
            ] }),
            n.jsx("textarea", {
              "aria-label": "提示词内容", placeholder: "在这里写你的提示词，输入 '{' 插入变量、输入 '/' 插入提示内容块",
              value: text,
              onChange: (event) => writeMessage(index, message.edition === "jinja2" ? { jinja2Text: event.target.value } : { text: event.target.value }),
              onKeyDown: (event) => {
                if (event.key === "{" && message.edition !== "jinja2") {
                  event.preventDefault();
                  closeMenus();
                  const rect = event.currentTarget.getBoundingClientRect();
                  setVarBox({ left: rect.left + 8, top: Math.min(rect.top + 28, window.innerHeight - 280), width: 220 });
                  setVarAt(index);
                }
              },
            }),
            message.edition === "jinja2" ? n.jsx("p", { className: "dfy-note", children: "Jinja 里写 {{ 变量名 }}。" }) : null,
          ] }, "msg" + index);
        }),
        n.jsx("button", { type: "button", className: "dfy-add", onClick: () => set("messages", form.messages.concat([{ role: "user", edition: "basic", text: "", jinja2Text: "" }])), children: "+ 添加消息" }),
      ] }),
      form.messages.some((item) => item.edition === "jinja2") ? field("Jinja 变量", n.jsxs("div", { children: [
        form.jinjaVariables.map((item, index) => n.jsxs("div", { className: "dfy-schema-row", children: [
          n.jsx("input", { className: "dfy-input", "aria-label": "变量名", placeholder: "变量名", value: item.variable, onChange: (event) => { const next = form.jinjaVariables.slice(); next[index] = { ...item, variable: event.target.value }; set("jinjaVariables", next); } }),
          n.jsx("input", { className: "dfy-input", style: { gridColumn: "2 / -1" }, "aria-label": "变量来源", placeholder: "{{节点名.字段}}", value: item.selector, onChange: (event) => { const next = form.jinjaVariables.slice(); next[index] = { ...item, selector: event.target.value }; set("jinjaVariables", next); } }),
        ] }, "jinja" + index)),
        n.jsx("button", { type: "button", className: "dfy-add", onClick: () => set("jinjaVariables", form.jinjaVariables.concat([{ variable: "", selector: "" }])), children: "+ 添加变量" }),
      ] })) : null,
      form.memoryOn ? field("记忆", n.jsxs("div", { children: [
        n.jsxs("div", { className: "dfy-line", children: [
          n.jsx("span", { className: "dfy-line-label", children: "记忆窗口" }),
          hubSwitch(form.windowOn, (on) => set("windowOn", on), "记忆窗口"),
        ] }),
        form.windowOn ? n.jsx("input", { className: "dfy-input", "aria-label": "记忆条数", value: form.windowSize, onChange: (event) => set("windowSize", event.target.value) }) : null,
        n.jsx("textarea", { className: "dfy-text", "aria-label": "用户消息", value: form.query, onChange: (event) => set("query", event.target.value) }),
      ] }), hubSwitch(form.memoryOn, (on) => set("memoryOn", on), "记忆")) : null,
      field("视觉", form.visionOn ? n.jsxs("div", { children: [
        n.jsx("input", { className: "dfy-input", style: { marginTop: 0 }, "aria-label": "图片变量", placeholder: "{{开始.上传文件}}", value: form.visionVar, onChange: (event) => set("visionVar", event.target.value) }),
        n.jsxs("select", { className: "dfy-select dfy-select-block", "aria-label": "分辨率", value: form.detail, onChange: (event) => set("detail", event.target.value), children: [n.jsx("option", { value: "high", children: "高" }), n.jsx("option", { value: "low", children: "低" })] }),
        selected && !selected.supportsVision ? n.jsx("p", { className: "dfy-warn", children: "当前这个模型不能看图。" }) : null,
      ] }) : null, hubSwitch(form.visionOn, (on) => set("visionOn", on), "视觉"), false, tip("打开后，把图片变量一并送给能看图的模型。")),
      field("启用推理标签分离", null, hubSwitch(form.reasoningFormat === "separated", (on) => set("reasoningFormat", on ? "separated" : "tagged"), "启用推理标签分离"), false, tip("从 think 标签中提取内容，并将其存储在 reasoning_content 字段中。")),
    ] }),
    menu(modelOpen, modelBox, form.modelSource === "variable"
      ? [n.jsx("button", { type: "button", className: "dfy-menu-item", onClick: () => { set("modelVariable", ""); set("modelConfigId", ""); setModelOpen(false); }, children: "不使用变量" })].concat(globals.map((item) => n.jsx("button", {
        type: "button", className: "dfy-menu-item" + (item.key === form.modelVariable ? " is-on" : ""),
        onClick: () => { setForm({ ...form, modelVariable: item.key, modelConfigId: "" }); setModelOpen(false); },
        children: item.key,
      }, item.key))).concat(globals.length ? [] : [n.jsx("div", { className: "dfy-menu-empty", children: "还没有模型变量。可以在下面填一个新名字。" })])
      : (models.length ? models.map((item) => n.jsx("button", {
        type: "button", className: "dfy-menu-item" + (item.id === form.modelConfigId ? " is-on" : ""),
        onClick: () => { set("modelConfigId", item.id); setModelOpen(false); },
        children: item.displayName + (item.supportsVision ? " · 可看图" : ""),
      }, item.id)) : [n.jsx("div", { className: "dfy-menu-empty", children: "还没有对话模型。请先在模型里添加一个。" })])),
    menu(contextOpen, contextBox, [n.jsx("button", { type: "button", className: "dfy-menu-item", onClick: () => { setForm({ ...form, contextOn: false, contextVar: "" }); setContextOpen(false); }, children: "不使用上下文" })].concat(choices.map((item) => n.jsx("button", {
      type: "button", className: "dfy-menu-item" + (form.contextVar === item.value ? " is-on" : ""),
      onClick: () => { setForm({ ...form, contextOn: true, contextVar: item.value }); setContextOpen(false); },
      children: item.label,
    }, item.value)))),
    menu(varAt >= 0, varBox, insertChoices.length ? insertChoices.map((item) => n.jsx("button", {
      type: "button", className: "dfy-menu-item",
      onClick: () => { insert(varAt, item.value); setVarAt(-1); },
      children: item.label,
    }, item.value)) : [n.jsx("div", { className: "dfy-menu-empty", children: "前面还没有可以插入的变量。" })]),
    menu(moreOpen, moreBox, n.jsx("button", { type: "button", className: "dfy-menu-item", onClick: () => window.__hubDeleteNode(node.id).catch((err) => setError(err.message || "没有删掉")), children: "删除节点" })),
    settingsOpen && !gearDisabled ? n.jsxs(n.Fragment, { children: [
      n.jsx("button", { type: "button", className: "dfy-mask", "aria-label": "关闭模型设置", onClick: () => setSettingsOpen(false) }),
      n.jsxs("div", { role: "dialog", "aria-label": "模型设置", className: "dfy-pop", style: popBox || { left: 16, top: 72, width: 387 }, children: [
        n.jsxs("div", { className: "dfy-pop-head", children: [
          n.jsx("h3", { className: "dfy-pop-title", children: "模型设置" }),
          n.jsx("button", { type: "button", className: "dfy-pop-close", "aria-label": "关闭", onClick: () => setSettingsOpen(false), children: "×" }),
        ] }),
        n.jsx("div", { className: "dfy-pop-body", children: !paramSpec ? n.jsx("p", { className: "dfy-note", children: "正在读取这个模型的参数" }) : paramSpec.error ? n.jsx("p", { className: "dfy-error", children: paramSpec.error }) : n.jsxs("div", { children: [
          n.jsxs("div", { className: "dfy-param-head", children: [
            n.jsx("div", { className: "dfy-title", children: "参数" }),
            paramSpec.preset ? n.jsxs("select", { className: "dfy-select dfy-preset", "aria-label": "加载预设", value: "", onChange: (event) => { applyPreset(event.target.value); event.target.value = ""; }, children: [
              n.jsx("option", { value: "", children: "加载预设" }),
            ].concat(HUB_LLM_PRESETS.map((item) => n.jsx("option", { value: item.id, children: item.label }, item.id))) }) : null,
          ] }),
          rules.map((rule) => {
            const locked = !!rule.required || rule.name === "stop";
            return n.jsxs("div", { className: "dfy-param", children: [
              n.jsxs("div", { className: "dfy-param-name", children: [
                locked ? null : hubSwitch(rule.name in form.params, (on) => toggleParam(rule, on), rule.label),
                n.jsx("span", { className: "dfy-param-label", children: rule.label }),
                tip(rule.help),
              ] }),
              n.jsx("div", { className: "dfy-param-ctl" + (locked || rule.name in form.params ? "" : " is-off"), children: paramControl(rule, shownParam(rule)) }),
            ] }, rule.name);
          }),
        ] }) }),
      ] }),
    ] }) : null,
    n.jsx("div", { className: "dfy-split" }),
    n.jsxs("div", { className: "dfy-output", children: [
      n.jsxs("div", { className: "dfy-output-head", children: [
        n.jsxs("button", { type: "button", className: "dfy-fold", "aria-expanded": outputOpen, onClick: () => setOutputOpen(!outputOpen), children: [
          n.jsx("svg", { className: outputOpen ? "dfy-chev is-open" : "dfy-chev", width: 14, height: 14, viewBox: "0 0 16 16", "aria-hidden": true, children: n.jsx("path", { d: "M6 4l4 4-4 4", fill: "none", stroke: "currentColor", strokeWidth: "1.4", strokeLinecap: "round", strokeLinejoin: "round" }) }),
          "输出变量",
        ] }),
        n.jsxs("div", { className: "dfy-struct", children: [
          "结构化输出",
          tip("结构化输出是一项功能，可确保模型始终生成符合您提供的 JSON 模式的响应"),
          hubSwitch(form.structuredOn, (on) => set("structuredOn", on), "结构化输出"),
        ] }),
      ] }),
      outputOpen ? n.jsxs("div", { children: [
        n.jsxs("div", { className: "dfy-var", children: [n.jsx("b", { children: "text" }), n.jsx("span", { children: "string" }), n.jsx("span", { children: "生成内容" })] }),
        n.jsxs("div", { className: "dfy-var", children: [n.jsx("b", { children: "reasoning_content" }), n.jsx("span", { children: "string" }), n.jsx("span", { children: "推理内容" })] }),
        n.jsxs("div", { className: "dfy-var", children: [n.jsx("b", { children: "usage" }), n.jsx("span", { children: "object" }), n.jsx("span", { children: "模型用量信息" })] }),
      ] }) : null,
      form.structuredOn ? n.jsxs("div", { children: [
        n.jsxs("div", { className: "dfy-schema-head", children: [
          n.jsxs("div", { className: "dfy-code", children: ["structured_output", n.jsx("span", { children: "object" })] }),
          n.jsx("button", { type: "button", className: "dfy-secondary", onClick: openSchema, children: "配置" }),
        ] }),
        outputOpen && schemaNames.length ? schemaNames.map((name) => n.jsxs("div", { className: "dfy-var", children: [
          n.jsx("b", { children: name }),
          n.jsx("span", { children: (form.schema.properties[name] && form.schema.properties[name].type) || "string" }),
          (form.schema.required || []).indexOf(name) >= 0 ? n.jsx("span", { children: "必填" }) : null,
        ] }, name)) : null,
        outputOpen && !schemaNames.length ? n.jsx("button", { type: "button", className: "dfy-empty", onClick: openSchema, children: "结构化输出尚未配置" }) : null,
      ] }) : null,
      error && !schemaOpen ? n.jsx("p", { className: "dfy-error", children: error }) : null,
    ] }),
    n.jsxs("div", { className: "dfy-line dfy-foot", children: [
      n.jsx("span", { className: "dfy-line-label", children: "失败时重试" }),
      hubSwitch(onError === "retry", setRetry, "失败时重试"),
    ] }),
    n.jsxs("div", { className: "dfy-line dfy-foot", children: [
      n.jsxs("span", { className: "dfy-line-label", children: ["异常处理", tip("出错后的实际处理方式：终止流程或自动重试 2 次。")] }),
      n.jsxs("select", { className: "dfy-mini", "aria-label": "异常处理", value: onError === "retry" ? "retry" : "stop", onChange: (ev) => setRetry(ev.target.value === "retry"), children: [
        n.jsx("option", { value: "stop", children: "终止流程" }),
        n.jsx("option", { value: "retry", children: "失败时重试" }),
      ] }),
    ] }),
    n.jsxs("div", { className: "dfy-next", children: [
      n.jsx("div", { className: "dfy-title", children: "下一步" }),
      nextNodes.map((item) => n.jsx("div", { className: "dfy-next-item", children: item.title || "节点" }, item.id)),
      n.jsx("button", {
        ref: nextRef, type: "button", className: "dfy-next-add", "aria-expanded": nextOpen,
        onClick: () => {
          if (nextOpen) { setNextOpen(false); return; }
          closeMenus();
          setNextBox(place(nextRef));
          setNextOpen(true);
        },
        children: "添加此工作流程中的下一个节点",
      }),
    ] }),
    menu(nextOpen, nextBox, (flowTargets(node.id).length ? flowTargets(node.id) : []).map((item) => n.jsx("button", {
      type: "button", className: "dfy-menu-item",
      onClick: () => { window.__hubConnectNode(node.id, item.id).then(() => { setNextOpen(false); }).catch((err) => setError(err.message || "没有连上")); },
      children: item.title || "节点",
    }, item.id)).concat(flowTargets(node.id).length ? [] : [n.jsx("div", { className: "dfy-menu-empty", children: "画布上还没有可以连接的节点。" })])),
        schemaOpen ? n.jsx("div", { className: "dfy-dialog-mask", children: n.jsxs("div", { className: "dfy-dialog", role: "dialog", "aria-label": "结构化输出 Schema", children: [
      n.jsxs("div", { className: "dfy-dialog-head", children: [
        n.jsx("div", { className: "dfy-dialog-title", children: "结构化输出 Schema" }),
        n.jsx("button", { type: "button", className: "dfy-ghost", onClick: () => { setSchemaOpen(false); setError(""); }, children: "关闭" }),
      ] }),
      n.jsxs("div", { className: "dfy-tabs", children: [
        n.jsx("button", { type: "button", className: schemaView === "visualEditor" ? "dfy-primary" : "dfy-secondary", onClick: () => switchSchemaView("visualEditor"), children: "Visual Editor" }),
        n.jsx("button", { type: "button", className: schemaView === "jsonSchema" ? "dfy-primary" : "dfy-secondary", onClick: () => switchSchemaView("jsonSchema"), children: "JSON Schema" }),
        n.jsx("button", { type: "button", className: "dfy-secondary", onClick: () => setImportOn(!importOn), children: "从 JSON 导入" }),
      ] }),
      importOn ? n.jsxs("div", { style: { marginTop: 12 }, children: [
        n.jsx("textarea", { className: "dfy-text", "aria-label": "导入 JSON", placeholder: "粘贴一个 JSON 对象，或一份 JSON Schema", value: importText, onChange: (event) => setImportText(event.target.value) }),
        n.jsx("button", { type: "button", className: "dfy-secondary", style: { marginTop: 8 }, onClick: applyImport, children: "应用" }),
      ] }) : null,
      schemaView === "visualEditor" ? n.jsxs("div", { style: { marginTop: 12 }, children: [
        draftFields.map((fieldItem, index) => n.jsxs("div", { className: "dfy-schema-row", children: [
          n.jsx("input", { className: "dfy-input", "aria-label": "字段名", placeholder: "字段名", value: fieldItem.name, onChange: (event) => { const next = draftFields.slice(); next[index] = { ...fieldItem, name: event.target.value }; setDraftFields(next); } }),
          n.jsxs("select", { className: "dfy-select", "aria-label": "字段类型", value: fieldItem.type, onChange: (event) => { const next = draftFields.slice(); next[index] = { ...fieldItem, type: event.target.value }; setDraftFields(next); }, children: HUB_SCHEMA_TYPES.map((item) => n.jsx("option", { value: item, children: item }, item)) }),
          n.jsx("input", { className: "dfy-input", "aria-label": "添加描述", placeholder: "添加描述", value: fieldItem.description, onChange: (event) => { const next = draftFields.slice(); next[index] = { ...fieldItem, description: event.target.value }; setDraftFields(next); } }),
          n.jsxs("label", { className: "dfy-param-label", style: { display: "flex", alignItems: "center", gap: 4 }, children: [n.jsx("input", { type: "checkbox", checked: !!fieldItem.required, onChange: (event) => { const next = draftFields.slice(); next[index] = { ...fieldItem, required: event.target.checked }; setDraftFields(next); } }), "必填"] }),
          n.jsx("button", { type: "button", className: "dfy-ghost", onClick: () => setDraftFields(draftFields.filter((_, at) => at !== index)), children: "删除" }),
          n.jsx("input", { className: "dfy-input", "aria-label": "枚举", placeholder: "枚举，用顿号分开", value: fieldItem.enumText, style: { gridColumn: "1 / -1" }, onChange: (event) => { const next = draftFields.slice(); next[index] = { ...fieldItem, enumText: event.target.value }; setDraftFields(next); } }),
        ] }, "field" + index)),
        n.jsx("button", { type: "button", className: "dfy-ghost", onClick: () => setDraftFields(draftFields.concat([{ name: "", type: "string", description: "", required: false, enumText: "", raw: null }])), children: "添加字段" }),
      ] }) : n.jsx("textarea", { className: "dfy-text", "aria-label": "JSON Schema", style: { minHeight: 220, marginTop: 12, fontFamily: "ui-monospace, SFMono-Regular, monospace" }, value: schemaText, onChange: (event) => setSchemaText(event.target.value) }),
      error ? n.jsx("p", { className: "dfy-error", children: error }) : null,
      n.jsx("div", { className: "dfy-actions", children: n.jsx("button", { type: "button", className: "dfy-primary", onClick: applySchema, children: "保存" }) }),
    ] }) }) : null,
  ] });
}
window.HubStartPanel = HubStartPanel;
window.HubNotePanel = HubNotePanel;
// 常用节点（指定回复、条件分支、知识检索等）共用的配置面板。配置自动保存，出口连线按真实的 sourceHandle 写进流程。
const HUB_OWN_PANEL = {
  reply: "指定回复", branch: "条件分支", knowledge: "知识检索", classify: "问题分类", extract: "信息提取",
  rewrite: "问题优化", agent: "Agent", text_join: "文本拼接", assigner: "变量赋值", list_op: "列表操作",
  aggregator: "变量聚合", http: "HTTP 请求", code: "代码", tool: "调用工具", subapp: "子应用",
  export: "导出文件", iteration: "迭代", loop: "循环", form: "表单输入", choice: "用户选择",
  handoff: "转人工", doc_parse: "文档解析", end: "结束",
};
const HUB_NO_TRY = { end: 1, form: 1, choice: 1, loop: 1, iteration: 1 };
const HUB_FORM_TYPES = [
  ["text", "单行文本"], ["textarea", "多行文本"], ["select", "单选下拉"],
  ["multiselect", "多选"], ["number", "数字"], ["checkbox", "勾选框"],
];
const HUB_OPS = [
  ["eq", "等于"], ["ne", "不等于"], ["contains", "包含"], ["not_contains", "不包含"], ["starts_with", "开头是"],
  ["gt", "大于"], ["gte", "大于等于"], ["lt", "小于"], ["lte", "小于等于"], ["empty", "为空"], ["not_empty", "不为空"],
];
window.__hubOwnPanel = (node) => !!(node && node.data && HUB_OWN_PANEL[node.data.hubType]);

function hubOutletsOf(type, config) {
  config = config || {};
  if (type === "branch") return (config.conditions || []).map((item) => ({ id: item.id, label: item.label || "条件" })).concat([{ id: "else", label: "否则" }]);
  if (type === "loop") return [{ id: "body", label: "循环体" }, { id: "done", label: "完成后" }];
  if (type === "iteration") return [{ id: "body", label: "迭代体" }, { id: "done", label: "完成后" }];
  if (type === "choice") return (config.options || []).map((item) => ({ id: item.id, label: item.label || "选项" }));
  if (type === "classify") return (config.categories || []).map((item) => ({ id: item.id, label: item.label || "分类" }));
  if (type === "handoff" || type === "end") return [];
  return [{ id: "out", label: "下一步" }];
}

function HubNodePanel({ node }) {
  const type = (node.data || {}).hubType;
  const [cfg, setCfg] = k.useState(null);
  const [title, setTitle] = k.useState((node.data && node.data.title) || "");
  const [desc, setDesc] = k.useState("");
  const [onError, setOnError] = k.useState("stop");
  const [error, setError] = k.useState("");
  const [lists, setLists] = k.useState({ kbs: [], tools: [], models: [], apps: [] });
  const [subappFields, setSubappFields] = k.useState([]);
  const [newGlobalKey, setNewGlobalKey] = k.useState("");
  const [newGlobalVal, setNewGlobalVal] = k.useState("");
  const [codeOutputsText, setCodeOutputsText] = k.useState("");
  const [, setTick] = k.useState(0);
  const skipSave = k.useRef(true);
  const saveRef = k.useRef(null);
  k.useEffect(() => {
    let alive = true;
    const app = window.__hubFlowApp;
    if (!app) return undefined;
    skipSave.current = true;
    hubApi("GET", "/apps/" + encodeURIComponent(app.id) + "/draft").then((loaded) => {
      if (!alive) return;
      const flow = (loaded.draft || {}).flow || {};
      const found = (flow.nodes || []).find((item) => item.id === node.id);
      if (!found) { setError("这一步还没写进已保存的流程"); return; }
      window.__hubDraftFlow = window.__hubDraftFlow || {};
      window.__hubDraftFlow[app.id] = flow;
      setTitle(found.title || "");
      setDesc(found.desc || "");
      setOnError(found.onError === "retry" ? "retry" : "stop");
      setCfg(found.config || {});
      if (type === "code") setCodeOutputsText(((found.config || {}).outputs || ["结果"]).join("、"));
    }).catch((err) => { if (alive) setError(err.message || "读不到这一步"); });
    Promise.all([hubTry("/knowledge-bases"), hubTry("/tools"), hubModels(), hubTry("/apps")]).then(([kbRes, toolRes, models, appRes]) => {
      if (!alive) return;
      setLists({
        kbs: kbRes.ok && Array.isArray(kbRes.data) ? kbRes.data : [],
        tools: toolRes.ok && Array.isArray(toolRes.data) ? toolRes.data.filter((item) => item.enabled !== false) : [],
        models: models || [],
        apps: appRes.ok && Array.isArray(appRes.data) ? appRes.data.filter((item) => item.status === "published" && item.id !== app.id) : [],
      });
    });
    return () => { alive = false; };
  }, [node.id]);
  const watchedSubapp = type === "subapp" && cfg ? (cfg.appId || "") : "";
  k.useEffect(() => {
    if (!watchedSubapp) { setSubappFields([]); return undefined; }
    let alive = true;
    hubTry("/apps/" + encodeURIComponent(watchedSubapp)).then((res) => {
      if (!alive) return;
      const fields = res.ok && res.data && res.data.draft && Array.isArray(res.data.draft.fields) ? res.data.draft.fields : [];
      setSubappFields(fields);
    });
    return () => { alive = false; };
  }, [watchedSubapp]);
  k.useEffect(() => {
    if (!cfg) return undefined;
    if (skipSave.current) { skipSave.current = false; return undefined; }
    const timer = setTimeout(() => { if (saveRef.current) saveRef.current(); }, 400);
    return () => clearTimeout(timer);
  }, [cfg]);
  if (!cfg) return n.jsx("p", { className: error ? "" : "faint", style: error ? { color: "#b42318" } : undefined, children: error || "正在读取…" });
  const set = (key, value) => setCfg({ ...cfg, [key]: value });
  const patchAt = (key, index, patch) => {
    const next = (cfg[key] || []).slice();
    next[index] = { ...next[index], ...patch };
    set(key, next);
  };
  const removeAt = (key, index) => set(key, (cfg[key] || []).filter((_, at) => at !== index));
  const push = (key, item) => set(key, (cfg[key] || []).concat([item]));
  const cleanConfig = (raw) => {
    if (type === "assigner") {
      return { ...raw, assignments: (raw.assignments || []).filter((item) => item && String(item.key || "").trim()) };
    }
    if (type === "aggregator") {
      return {
        ...raw,
        groups: (raw.groups || []).filter((g) => g && String(g.name || "").trim()).map((g) => ({
          name: String(g.name).trim(),
          variables: (g.variables || []).filter((v) => String(v || "").trim()),
        })),
      };
    }
    if (type === "extract") {
      return { ...raw, fields: (raw.fields || []).filter((item) => item && String(item.key || "").trim()) };
    }
    if (type === "form") {
      return {
        ...raw,
        fields: (raw.fields || []).filter((item) => item && String(item.key || "").trim()).map((item) => ({
          key: String(item.key).trim(),
          label: String(item.label || item.key).trim().slice(0, 20),
          type: item.type || "text",
          required: !!item.required,
          placeholder: String(item.placeholder || "").slice(0, 60),
          options: item.type === "select" || item.type === "multiselect" ? (item.options || []).filter(Boolean) : [],
        })),
      };
    }
    if (type === "loop" && raw.mode === "condition") {
      return { ...raw, variables: (raw.variables || []).filter((item) => item && String(item.key || "").trim()) };
    }
    return raw;
  };
  saveRef.current = () => {
    setError("");
    const config = cleanConfig(cfg);
    const handles = hubOutletsOf(type, config).map((item) => item.id);
    window.__hubUpdateNode(node.id, (item, flow) => {
      item.config = config;
      flow.edges = (flow.edges || []).filter((edge) => edge.source !== node.id || handles.indexOf(edge.sourceHandle || "out") >= 0);
    }).then(() => setTick((value) => value + 1)).catch((err) => setError(err.message || "没有保存"));
  };
  const choices = hubVarChoices(node.id).filter((item) => item.value !== "{{上下文}}");
  const varPick = (onPick) => n.jsxs("select", {
    className: "dfy-select dfy-select-ghost", "aria-label": "插入变量", value: "",
    onChange: (event) => { if (event.target.value) onPick(event.target.value); event.target.value = ""; },
    children: [n.jsx("option", { value: "", children: "插入变量" })].concat(choices.map((item) => n.jsx("option", { value: item.value, children: item.label }, item.value))),
  });
  const field = (label, body, ops) => n.jsxs("section", { className: "dfy-field", children: [
    n.jsxs("div", { className: "dfy-field-head", children: [n.jsx("div", { className: "dfy-title", children: label }), ops || null] }),
    body ? n.jsx("div", { className: "dfy-field-body", children: body }) : null,
  ] });
  const area = (label, key, rows) => field(label, n.jsx("textarea", {
    className: "dfy-text", "aria-label": label, style: { minHeight: rows || 90 }, value: cfg[key] || "",
    onChange: (event) => set(key, event.target.value),
  }), varPick((value) => set(key, (cfg[key] || "") + value)));
  const line = (label, key, placeholder) => field(label, n.jsx("input", {
    className: "dfy-input", "aria-label": label, placeholder: placeholder || "", value: cfg[key] == null ? "" : cfg[key],
    onChange: (event) => set(key, event.target.value),
  }), varPick((value) => set(key, (cfg[key] || "") + value)));
  const pick = (label, key, options, fallback) => field(label, n.jsx("select", {
    className: "dfy-select", "aria-label": label, value: cfg[key] || fallback,
    onChange: (event) => set(key, event.target.value),
    children: options.map((item) => n.jsx("option", { value: item[0], children: item[1] }, item[0])),
  }));
  const num = (label, key, fallback, min, max, step) => field(label, n.jsx("input", {
    className: "dfy-input", type: "number", "aria-label": label, min: min, max: max, step: step || 1,
    value: cfg[key] == null ? fallback : cfg[key],
    onChange: (event) => { const value = Number(event.target.value); set(key, Number.isFinite(value) ? value : fallback); },
  }));
  const check = (label, key) => n.jsxs("label", { style: { display: "flex", gap: 8, alignItems: "center", margin: "8px 0" }, children: [
    n.jsx("input", { type: "checkbox", checked: !!cfg[key], onChange: (event) => set(key, event.target.checked) }), label,
  ] });
  const modelPick = () => field("模型", n.jsxs("select", {
    className: "dfy-select", "aria-label": "模型", value: cfg.modelConfigId || "",
    onChange: (event) => set("modelConfigId", event.target.value || null),
    children: [n.jsx("option", { value: "", children: "默认模型" })].concat(lists.models.map((item) => n.jsx("option", { value: item.id, children: item.displayName }, item.id))),
  }));
  const addButton = (label, onClick) => n.jsx("button", { type: "button", className: "dfy-add", onClick: onClick, children: label });
  const dropButton = (onClick) => n.jsx("button", { type: "button", className: "dfy-ghost", "aria-label": "删除", onClick: onClick, children: "删除" });
  const rowStyle = { display: "grid", gap: 6, padding: "8px 0", borderBottom: "1px solid var(--border)" };

  const conditionBlock = (item, index) => n.jsxs("div", { style: rowStyle, "data-condition": item.id, children: [
    n.jsxs("div", { style: { display: "flex", gap: 6 }, children: [
      n.jsx("input", { className: "dfy-input", "aria-label": "条件名称", value: item.label, onChange: (event) => patchAt("conditions", index, { label: event.target.value }) }),
      n.jsxs("select", { className: "dfy-select", "aria-label": "满足方式", value: item.match || "all", onChange: (event) => patchAt("conditions", index, { match: event.target.value }), children: [
        n.jsx("option", { value: "all", children: "全部满足" }), n.jsx("option", { value: "any", children: "任一满足" }),
      ] }),
      dropButton(() => removeAt("conditions", index)),
    ] }),
    (item.rules || []).map((rule, at) => {
      const writeRule = (patch) => patchAt("conditions", index, { rules: item.rules.map((one, i) => (i === at ? { ...one, ...patch } : one)) });
      return n.jsxs("div", { style: { display: "grid", gap: 4 }, children: [
        n.jsxs("div", { style: { display: "flex", gap: 6 }, children: [
          n.jsx("input", { className: "dfy-input", "aria-label": "判断的变量", placeholder: "{{开始.用户问题}}", value: rule.left || "", onChange: (event) => writeRule({ left: event.target.value }) }),
          varPick((value) => writeRule({ left: (rule.left || "") + value })),
        ] }),
        n.jsxs("div", { style: { display: "flex", gap: 6 }, children: [
          n.jsx("select", { className: "dfy-select", "aria-label": "比较方式", value: rule.op || "eq", onChange: (event) => writeRule({ op: event.target.value }), children: HUB_OPS.map((op) => n.jsx("option", { value: op[0], children: op[1] }, op[0])) }),
          rule.op === "empty" || rule.op === "not_empty" ? null : n.jsx("input", { className: "dfy-input", "aria-label": "比较的值", placeholder: "值", value: rule.right || "", onChange: (event) => writeRule({ right: event.target.value }) }),
          dropButton(() => patchAt("conditions", index, { rules: item.rules.filter((_, i) => i !== at) })),
        ] }),
      ] }, at);
    }),
    addButton("添加条件", () => patchAt("conditions", index, { rules: (item.rules || []).concat([{ left: "", op: "contains", right: "" }]) })),
  ] }, item.id);

  const labelList = (key, label, noun, extra) => field(label, n.jsxs("div", { children: [
    (cfg[key] || []).map((item, index) => n.jsxs("div", { style: { display: "flex", gap: 6, marginBottom: 6 }, children: [
      n.jsx("input", { className: "dfy-input", "aria-label": noun + "名称", value: item.label || "", maxLength: 20, onChange: (event) => patchAt(key, index, { label: event.target.value }) }),
      extra ? extra(item, index) : null,
      dropButton(() => removeAt(key, index)),
    ] }, item.id)),
    addButton("添加" + noun, () => push(key, { id: hubId("c"), label: noun + " " + ((cfg[key] || []).length + 1) })),
  ] }));

  const body = [];
  if (type === "reply") body.push(area("回复内容", "content", 140));
  if (type === "branch") {
    body.push(field("条件", n.jsxs("div", { children: [
      (cfg.conditions || []).map(conditionBlock),
      addButton("添加分支", () => push("conditions", { id: hubId("c"), label: "条件 " + ((cfg.conditions || []).length + 1), match: "all", rules: [{ left: "", op: "contains", right: "" }] })),
    ] })));
  }
  if (type === "knowledge") {
    const picked = cfg.knowledgeBaseIds || [];
    body.push(field("知识库", lists.kbs.length ? lists.kbs.map((kb) => n.jsxs("label", { style: { display: "flex", gap: 8, alignItems: "center", margin: "4px 0" }, children: [
      n.jsx("input", { type: "checkbox", "aria-label": kb.name, checked: picked.indexOf(kb.id) >= 0, onChange: (event) => set("knowledgeBaseIds", event.target.checked ? picked.concat([kb.id]) : picked.filter((id) => id !== kb.id)) }), kb.name,
    ] }, kb.id)) : n.jsx("p", { className: "faint", children: "还没有可用的知识库" })));
    body.push(line("查询变量", "query", "{{开始.用户问题}}"));
    body.push(pick("检索方式", "mode", [["hybrid", "混合检索"], ["semantic", "向量检索"], ["keyword", "关键词检索"]], "hybrid"));
    body.push(num("返回条数", "topK", 5, 1, 20));
    body.push(num("相关度下限", "threshold", 0, 0, 1, 0.05));
  }
  if (type === "classify") {
    body.push(modelPick());
    body.push(line("输入变量", "input", "{{开始.用户问题}}"));
    body.push(labelList("categories", "分类", "分类", (item, index) => n.jsx("input", {
      className: "dfy-input", "aria-label": "分类说明", placeholder: "说明（可选）", value: item.hint || "",
      onChange: (event) => patchAt("categories", index, { hint: event.target.value }),
    })));
  }
  if (type === "extract") {
    body.push(modelPick());
    body.push(area("输入文本", "input", 80));
    body.push(field("提取字段", n.jsxs("div", { children: [
      (cfg.fields || []).map((item, index) => n.jsxs("div", { style: { display: "flex", gap: 6, marginBottom: 6 }, children: [
        n.jsx("input", { className: "dfy-input", "aria-label": "字段名", placeholder: "字段名", value: item.key || "", onChange: (event) => patchAt("fields", index, { key: event.target.value }) }),
        n.jsx("select", { className: "dfy-select", style: { width: 92, flex: "0 0 auto" }, "aria-label": "提取类型", value: item.type || "string", onChange: (event) => patchAt("fields", index, { type: event.target.value }), children: HUB_SCHEMA_TYPES.map((t) => n.jsx("option", { value: t, children: t }, t)) }),
        n.jsx("input", { className: "dfy-input", "aria-label": "提取说明", placeholder: "说明", value: item.hint || "", onChange: (event) => patchAt("fields", index, { hint: event.target.value }) }),
        dropButton(() => removeAt("fields", index)),
      ] }, index)),
      addButton("添加字段", () => {
        const used = (cfg.fields || []).map((item) => item.key);
        let at = used.length + 1;
        while (used.indexOf("字段" + at) >= 0) at += 1;
        push("fields", { key: "字段" + at, type: "string", hint: "" });
      }),
    ] })));
  }
  if (type === "rewrite") {
    body.push(modelPick());
    body.push(line("当前问题", "query", "{{开始.用户问题}}"));
    body.push(check("携带历史对话", "useHistory"));
    if (cfg.useHistory !== false) body.push(num("历史轮数", "historyTurns", 6, 1, 20));
    body.push(area("改写提示词", "prompt", 90));
  }
  if (type === "subapp") {
    body.push(field("已发布子应用", n.jsxs("select", {
      className: "dfy-select", "aria-label": "已发布子应用", value: cfg.appId || "",
      onChange: (event) => setCfg({ ...cfg, appId: event.target.value || null, fields: {} }),
      children: [n.jsx("option", { value: "", children: "选择已发布应用" })].concat(
        (lists.apps || []).map((item) => n.jsx("option", { value: item.id, children: item.name }, item.id))
      ),
    })));
    body.push(line("输入问题", "question", "{{开始.用户问题}}"));
    subappFields.forEach((f) => {
      const fMap = cfg.fields || {};
      body.push(field((f.label || f.key) + (f.required ? " *" : ""), n.jsx("input", {
        className: "dfy-input", "aria-label": "子应用字段 " + f.key, placeholder: f.placeholder || f.key, value: fMap[f.key] || "",
        onChange: (event) => set("fields", { ...fMap, [f.key]: event.target.value }),
      }), varPick((value) => set("fields", { ...fMap, [f.key]: (fMap[f.key] || "") + value }))));
    });
  }
  if (type === "export") {
    body.push(pick("文件格式", "format", [["docx", "Word (.docx)"], ["pdf", "PDF (.pdf)"], ["xlsx", "Excel (.xlsx)"]], "docx"));
    body.push(pick("文档模板", "template", [["report", "报告模板（标题+正文）"], ["table", "表格汇总模板"], ["plain", "简洁正文模板"]], "report"));
    body.push(line("文档标题", "title", "选填，可引用变量"));
    body.push(area("导出内容", "content", 120));
    body.push(line("文件名", "filename", "导出文档"));
  }
  if (type === "agent") {
    const pickedTools = cfg.toolIds || [];
    body.push(modelPick());
    body.push(area("系统指令", "instruction", 80));
    body.push(area("查询内容", "query", 70));
    body.push(field("可用工具", lists.tools.length ? lists.tools.map((tool) => n.jsxs("label", { style: { display: "flex", gap: 8, alignItems: "center", margin: "4px 0" }, children: [
      n.jsx("input", { type: "checkbox", "aria-label": "工具 " + tool.name, checked: pickedTools.indexOf(tool.id) >= 0, onChange: (event) => set("toolIds", event.target.checked ? pickedTools.concat([tool.id]) : pickedTools.filter((id) => id !== tool.id)) }),
      tool.name,
    ] }, tool.id)) : n.jsx("p", { className: "faint", children: "工具库里还没有启用的工具" })));
    body.push(num("最大推理步数", "maxSteps", 5, 1, 20));
  }
  if (type === "text_join") body.push(area("拼接模板", "template", 140));
  if (type === "assigner") {
    const allGlobals = ((window.__hubDraftFlow && window.__hubFlowApp && (window.__hubDraftFlow[window.__hubFlowApp.id] || {}).settings) || {}).variables || [];
    const globals = allGlobals.filter((item) => item.valueType !== "llm");
    const addGlobal = () => {
      const key = newGlobalKey.trim();
      if (!key) return;
      setError("");
      hubMutateFlow((f) => {
        f.settings = f.settings || { variables: [] };
        f.settings.variables = f.settings.variables || [];
        if (f.settings.variables.some((v) => v.key === key)) throw new Error("已经有同名的全局变量");
        f.settings.variables.push({ key, label: key, valueType: "text", defaultValue: newGlobalVal });
      }).then(() => { setNewGlobalKey(""); setNewGlobalVal(""); setTick((v) => v + 1); }).catch((err) => setError(err.message || "没有添加全局变量"));
    };
    const dropGlobal = (key) => {
      setError("");
      hubMutateFlow((f) => {
        f.settings = f.settings || { variables: [] };
        f.settings.variables = (f.settings.variables || []).filter((v) => v.key !== key);
      }).then(() => setTick((v) => v + 1)).catch((err) => setError(err.message || "没有删除全局变量"));
    };
    body.push(field("全局变量", n.jsxs("div", { children: [
      globals.map((one) => n.jsxs("div", { style: { display: "flex", gap: 6, alignItems: "center", marginBottom: 4 }, children: [
        n.jsx("span", { className: "dfy-badge", children: one.key }),
        n.jsx("span", { className: "faint", style: { flex: 1, fontSize: 12 }, children: one.defaultValue ? ("默认：" + one.defaultValue) : "默认为空" }),
        dropButton(() => dropGlobal(one.key)),
      ] }, one.key)),
      n.jsxs("div", { style: { display: "flex", gap: 6, marginTop: 6 }, children: [
        n.jsx("input", { className: "dfy-input", "aria-label": "新全局变量名", placeholder: "变量名", value: newGlobalKey, onChange: (event) => setNewGlobalKey(event.target.value) }),
        n.jsx("input", { className: "dfy-input", "aria-label": "全局变量默认值", placeholder: "默认值", value: newGlobalVal, onChange: (event) => setNewGlobalVal(event.target.value) }),
        n.jsx("button", { type: "button", className: "dfy-secondary", onClick: addGlobal, children: "添加变量" }),
      ] }),
    ] })));
    body.push(field("赋值", n.jsxs("div", { children: [
      (cfg.assignments || []).map((item, index) => n.jsxs("div", { style: rowStyle, children: [
        n.jsxs("select", { className: "dfy-select", "aria-label": "全局变量", value: item.key || "", onChange: (event) => patchAt("assignments", index, { key: event.target.value }), children: [n.jsx("option", { value: "", children: "选择全局变量" })].concat(globals.map((one) => n.jsx("option", { value: one.key, children: one.label || one.key }, one.key))) }),
        n.jsxs("div", { style: { display: "flex", gap: 6 }, children: [
          n.jsx("input", { className: "dfy-input", "aria-label": "新值", placeholder: "新值", value: item.value || "", onChange: (event) => patchAt("assignments", index, { value: event.target.value }) }),
          varPick((value) => patchAt("assignments", index, { value: (item.value || "") + value })),
          dropButton(() => removeAt("assignments", index)),
        ] }),
      ] }, index)),
      globals.length ? addButton("添加赋值", () => push("assignments", { key: globals[0].key, value: "" })) : n.jsx("p", { className: "faint", children: "先在上方添加一个全局变量" }),
    ] })));
  }
  if (type === "list_op") {
    body.push(line("列表变量", "source", "{{节点.结果}}"));
    body.push(line("只保留包含", "contains", "留空表示不筛选"));
    body.push(pick("排序", "sort", [["none", "不排序"], ["asc", "升序"], ["desc", "降序"]], "none"));
    body.push(num("只取前几条", "take", 0, 0, 100));
    body.push(pick("取哪几项", "pick", [["all", "全部"], ["first", "第一项"], ["last", "最后一项"]], "all"));
  }
  if (type === "aggregator") {
    body.push(field("分组", n.jsxs("div", { children: [
      (cfg.groups || []).map((group, index) => n.jsxs("div", { style: rowStyle, children: [
        n.jsxs("div", { style: { display: "flex", gap: 6 }, children: [
          n.jsx("input", { className: "dfy-input", "aria-label": "输出字段名", placeholder: "输出字段名", value: group.name || "", onChange: (event) => patchAt("groups", index, { name: event.target.value }) }),
          dropButton(() => removeAt("groups", index)),
        ] }),
        (group.variables || []).map((variable, at) => n.jsxs("div", { style: { display: "flex", gap: 6 }, children: [
          n.jsxs("select", { className: "dfy-select", "aria-label": "聚合的变量", value: variable, onChange: (event) => patchAt("groups", index, { variables: group.variables.map((one, i) => (i === at ? event.target.value : one)) }), children: [n.jsx("option", { value: "", children: "选择变量" })].concat(choices.map((item) => n.jsx("option", { value: item.value, children: item.label }, item.value))) }),
          dropButton(() => patchAt("groups", index, { variables: group.variables.filter((_, i) => i !== at) })),
        ] }, at)),
        addButton("添加变量", () => patchAt("groups", index, { variables: (group.variables || []).concat([""]) })),
      ] }, index)),
      addButton("添加分组", () => {
        const used = (cfg.groups || []).map((g) => g.name);
        let at = used.length + 1;
        while (used.indexOf("结果" + at) >= 0) at += 1;
        push("groups", { name: "结果" + at, variables: [] });
      }),
    ] })));
  }
  if (type === "http") {
    body.push(pick("请求方法", "method", ["GET", "POST", "PUT", "PATCH", "DELETE"].map((item) => [item, item]), "GET"));
    body.push(line("请求地址", "url", "https://"));
    body.push(area("请求头", "headers", 60));
    body.push(area("请求正文", "body", 80));
    body.push(num("超时秒数", "timeout", 30, 1, 60));
  }
  if (type === "code") {
    const renameInput = (oldName, raw) => {
      const nextName = String(raw || "").trim();
      if (!nextName || nextName === oldName || (cfg.inputs && nextName in cfg.inputs)) return;
      const next = {};
      Object.keys(cfg.inputs || {}).forEach((kName) => { next[kName === oldName ? nextName : kName] = cfg.inputs[kName]; });
      set("inputs", next);
    };
    body.push(field("输入变量", n.jsxs("div", { children: [
      Object.keys(cfg.inputs || {}).map((name) => n.jsxs("div", { style: { display: "flex", gap: 6, marginBottom: 6 }, children: [
        n.jsx("input", { className: "dfy-input", style: { width: 92, flex: "0 0 auto" }, "aria-label": "输入参数名 " + name, defaultValue: name, onBlur: (event) => renameInput(name, event.target.value) }),
        n.jsxs("select", { className: "dfy-select", "aria-label": "来源变量 " + name, value: cfg.inputs[name], onChange: (event) => set("inputs", { ...cfg.inputs, [name]: event.target.value }), children: [n.jsx("option", { value: "", children: "选择变量" })].concat(choices.map((item) => n.jsx("option", { value: item.value, children: item.label }, item.value))) }),
        dropButton(() => { const next = { ...cfg.inputs }; delete next[name]; set("inputs", next); }),
      ] }, name)),
      addButton("添加输入", () => {
        const names = Object.keys(cfg.inputs || {});
        let at = names.length + 1;
        while (names.indexOf("arg" + at) >= 0) at += 1;
        set("inputs", { ...(cfg.inputs || {}), ["arg" + at]: "" });
      }),
    ] })));
    body.push(field("代码", n.jsx("textarea", { className: "dfy-text", "aria-label": "代码", style: { minHeight: 180, fontFamily: "ui-monospace, SFMono-Regular, monospace" }, value: cfg.code || "", onChange: (event) => set("code", event.target.value) })));
    body.push(field("输出字段", n.jsx("input", {
      className: "dfy-input", "aria-label": "输出字段", placeholder: "用顿号分开", value: codeOutputsText,
      onChange: (event) => {
        const raw = event.target.value;
        setCodeOutputsText(raw);
        const list = raw.split(/[、,，\s]+/).filter(Boolean);
        if (list.length) set("outputs", list);
      },
    })));
  }
  if (type === "tool") {
    const tool = lists.tools.find((item) => item.id === cfg.toolId);
    body.push(field("工具", n.jsxs("select", {
      className: "dfy-select", "aria-label": "工具", value: cfg.toolId || "",
      onChange: (event) => setCfg({ ...cfg, toolId: event.target.value || null, args: {} }),
      children: [n.jsx("option", { value: "", children: "选择工具" })].concat(lists.tools.map((item) => n.jsx("option", { value: item.id, children: item.name }, item.id))),
    })));
    ((tool && tool.parameters) || []).forEach((param) => {
      const args = cfg.args || {};
      body.push(field(param.name + (param.required ? " *" : ""), n.jsx("input", {
        className: "dfy-input", "aria-label": "参数 " + param.name, placeholder: param.description || "", value: args[param.name] || "",
        onChange: (event) => set("args", { ...args, [param.name]: event.target.value }),
      }), varPick((value) => set("args", { ...args, [param.name]: (args[param.name] || "") + value }))));
    });
    body.push(check("执行前需要用户确认", "confirm"));
  }
  if (type === "iteration") {
    body.push(line("输入数组", "source", "{{节点.items}}"));
    body.push(line("收集字段", "outputVar", "{{体节点.文本}}"));
    body.push(num("最多处理几项", "maxItems", 30, 1, 30));
  }
  if (type === "loop") {
    const mode = cfg.mode === "condition" ? "condition" : "items";
    body.push(pick("循环方式", "mode", [["condition", "按条件循环"], ["items", "按列表逐项处理（旧版兼容）"]], mode));
    if (mode === "condition") {
      body.push(field("循环变量", n.jsxs("div", { children: [
        (cfg.variables || []).map((item, index) => n.jsxs("div", { style: rowStyle, children: [
          n.jsxs("div", { style: { display: "flex", gap: 6 }, children: [
            n.jsx("input", { className: "dfy-input", "aria-label": "变量名", placeholder: "变量名（如 count）", value: item.key || "", onChange: (event) => patchAt("variables", index, { key: event.target.value }) }),
            n.jsx("input", { className: "dfy-input", "aria-label": "初始值", placeholder: "初始值", value: item.initialValue == null ? "" : item.initialValue, onChange: (event) => patchAt("variables", index, { initialValue: event.target.value }) }),
            dropButton(() => removeAt("variables", index)),
          ] }),
          n.jsxs("div", { style: { display: "flex", gap: 6 }, children: [
            n.jsxs("select", { className: "dfy-select", "aria-label": "更新方式", value: item.updateMode || "set", onChange: (event) => patchAt("variables", index, { updateMode: event.target.value }), children: [
              n.jsx("option", { value: "inc", children: "每轮累加" }), n.jsx("option", { value: "set", children: "每轮设为" }),
            ] }),
            n.jsx("input", { className: "dfy-input", "aria-label": "更新值", placeholder: item.updateMode === "inc" ? "1" : "{{节点.字段}}", value: item.updateValue == null ? "" : item.updateValue, onChange: (event) => patchAt("variables", index, { updateValue: event.target.value }) }),
            varPick((value) => patchAt("variables", index, { updateValue: (item.updateValue || "") + value })),
          ] }),
        ] }, index)),
        addButton("添加循环变量", () => {
          const used = (cfg.variables || []).map((v) => v.key);
          let at = used.length + 1;
          while (used.indexOf("v" + at) >= 0) at += 1;
          push("variables", { key: "v" + at, initialValue: "0", updateMode: "inc", updateValue: "1" });
        }),
      ] })));
      body.push(field("终止条件", n.jsxs("div", { children: [
        n.jsxs("select", { className: "dfy-select", style: { marginBottom: 6 }, "aria-label": "终止满足方式", value: cfg.breakMatch || "all", onChange: (event) => set("breakMatch", event.target.value), children: [
          n.jsx("option", { value: "all", children: "全部满足时退出" }), n.jsx("option", { value: "any", children: "任一满足时退出" }),
        ] }),
        (cfg.breakConditions || []).map((rule, at) => n.jsxs("div", { style: rowStyle, children: [
          n.jsxs("div", { style: { display: "flex", gap: 6 }, children: [
            n.jsx("input", { className: "dfy-input", "aria-label": "终止判断变量", placeholder: "{{循环.count}}", value: rule.left || "", onChange: (event) => patchAt("breakConditions", at, { left: event.target.value }) }),
            varPick((value) => patchAt("breakConditions", at, { left: (rule.left || "") + value })),
          ] }),
          n.jsxs("div", { style: { display: "flex", gap: 6 }, children: [
            n.jsx("select", { className: "dfy-select", "aria-label": "终止比较方式", value: rule.op || "gte", onChange: (event) => patchAt("breakConditions", at, { op: event.target.value }), children: HUB_OPS.map((op) => n.jsx("option", { value: op[0], children: op[1] }, op[0])) }),
            rule.op === "empty" || rule.op === "not_empty" ? null : n.jsx("input", { className: "dfy-input", "aria-label": "终止比较值", placeholder: "3", value: rule.right || "", onChange: (event) => patchAt("breakConditions", at, { right: event.target.value }) }),
            dropButton(() => removeAt("breakConditions", at)),
          ] }),
        ] }, at)),
        addButton("添加终止条件", () => push("breakConditions", { left: "", op: "gte", right: "" })),
      ] })));
      body.push(num("最大次数", "maxIterations", 10, 1, 30));
    } else {
      body.push(area("循环内容", "source", 70));
      body.push(pick("拆分方式", "split", [["files", "按上传文件"], ["lines", "按行"], ["blocks", "按空行分段"], ["separator", "按分隔符"], ["json", "JSON 数组"]], "lines"));
      if (cfg.split === "separator") body.push(line("分隔符", "separator", ""));
      body.push(num("最多处理几项", "maxItems", 10, 1, 30));
      body.push(area("每项收集的内容", "collect", 70));
    }
  }
  if (type === "form") {
    body.push(area("提示语", "prompt", 70));
    body.push(field("表单字段", n.jsxs("div", { children: [
      (cfg.fields || []).map((item, index) => n.jsxs("div", { style: rowStyle, children: [
        n.jsxs("div", { style: { display: "flex", gap: 6 }, children: [
          n.jsx("input", { className: "dfy-input", "aria-label": "字段名", placeholder: "字段名（如 reason）", value: item.key || "", onChange: (event) => patchAt("fields", index, { key: event.target.value }) }),
          n.jsx("input", { className: "dfy-input", "aria-label": "显示名", placeholder: "显示名", value: item.label || "", maxLength: 20, onChange: (event) => patchAt("fields", index, { label: event.target.value }) }),
          dropButton(() => removeAt("fields", index)),
        ] }),
        n.jsxs("div", { style: { display: "flex", gap: 6, alignItems: "center" }, children: [
          n.jsx("select", { className: "dfy-select", "aria-label": "字段类型", value: item.type || "text", onChange: (event) => patchAt("fields", index, { type: event.target.value }), children: HUB_FORM_TYPES.map((t) => n.jsx("option", { value: t[0], children: t[1] }, t[0])) }),
          n.jsxs("label", { style: { display: "flex", gap: 4, alignItems: "center", fontSize: 12, whiteSpace: "nowrap" }, children: [
            n.jsx("input", { type: "checkbox", "aria-label": "必填", checked: !!item.required, onChange: (event) => patchAt("fields", index, { required: event.target.checked }) }), "必填",
          ] }),
        ] }),
        item.type === "select" || item.type === "multiselect" ? n.jsx("input", {
          className: "dfy-input", "aria-label": "选项列表", placeholder: "选项，用顿号分开",
          value: (item.options || []).join("、"),
          onChange: (event) => patchAt("fields", index, { options: event.target.value.split(/[、,，]+/).map((s) => s.trim()).filter(Boolean) }),
        }) : null,
      ] }, index)),
      addButton("添加字段", () => {
        const used = (cfg.fields || []).map((item) => item.key);
        let at = used.length + 1;
        while (used.indexOf("field" + at) >= 0) at += 1;
        push("fields", { key: "field" + at, label: "字段 " + at, type: "text", required: false, options: [] });
      }),
    ] })));
  }
  if (type === "choice") {
    body.push(area("提示语", "prompt", 70));
    body.push(labelList("options", "选项", "选项"));
    body.push(check("允许用户补充说明", "allowNote"));
    body.push(num("最多重来几次", "maxRounds", 3, 1, 10));
  }
  if (type === "handoff") body.push(area("转人工原因", "reason", 90));
  if (type === "doc_parse") body.push(n.jsx("p", { className: "faint", children: "读取用户上传的文件，把文字交给后面的节点。没有可填的设置。" }));
  if (type === "end") body.push(n.jsx("p", { className: "faint", children: "流程在这里结束。" }));

  const flow = window.__hubDraftFlow && window.__hubFlowApp && window.__hubDraftFlow[window.__hubFlowApp.id];
  const outlets = hubOutletsOf(type, cfg);
  const targets = flowTargets(node.id);
  const connected = (handle) => {
    const edge = ((flow && flow.edges) || []).find((item) => item.source === node.id && (item.sourceHandle || "out") === handle);
    return edge ? edge.target : "";
  };
  const outletRows = outlets.map((outlet) => n.jsxs("div", { style: { display: "flex", gap: 8, alignItems: "center", margin: "6px 0" }, "data-outlet": outlet.id, children: [
    n.jsx("span", { style: { minWidth: 72, fontSize: 13 }, children: outlet.label }),
    n.jsxs("select", {
      className: "dfy-select", "aria-label": outlet.label + "连到", value: connected(outlet.id),
      onChange: (event) => window.__hubConnectNode(node.id, event.target.value, outlet.id).then(() => setTick((value) => value + 1)).catch((err) => setError(err.message || "没有连上")),
      children: [n.jsx("option", { value: "", children: "未连接" })].concat(targets.map((item) => n.jsx("option", { value: item.id, children: item.title || "节点" }, item.id))),
    }),
  ] }, outlet.id));
  const outputs = hubNodeOutputs({ type: type, title: title, config: cfg }).filter(Boolean);
  const commitTitle = () => {
    const value = title.trim() || HUB_OWN_PANEL[type];
    setTitle(value);
    if (window.__hubPatchCanvas) window.__hubPatchCanvas(node.id, { title: value });
    window.__hubUpdateNode(node.id, (item) => { item.title = value; }).catch((err) => setError(err.message || "没有保存"));
  };
  return n.jsxs("div", { className: "dfy", "data-node-panel": type, children: [
    n.jsxs("div", { className: "dfy-head", children: [
      n.jsx("input", { className: "dfy-title-input", "aria-label": "节点名称", value: title, onChange: (event) => setTitle(event.target.value), onBlur: commitTitle }),
      n.jsx("button", { type: "button", className: "dfy-head-btn", "aria-label": "关闭", onClick: () => window.__hubClearSelection && window.__hubClearSelection(), children: "×" }),
    ] }),
    n.jsxs("label", { className: "dfy-desc", children: [
      n.jsx("span", { children: "描述" }),
      n.jsx("input", { "aria-label": "描述", placeholder: "添加描述…", value: desc, onChange: (event) => setDesc(event.target.value), onBlur: () => window.__hubUpdateNode(node.id, (item) => { item.desc = desc.slice(0, 100); }).catch((err) => setError(err.message || "没有保存")) }),
    ] }),
    n.jsxs("div", { className: "dfy-body", children: [
      body,
      outputs.length ? field("输出变量", n.jsx("div", { style: { display: "flex", flexWrap: "wrap", gap: 4 }, children: outputs.map((name) => n.jsx("span", { className: "dfy-badge", children: name }, name)) })) : null,
      type !== "end" && type !== "handoff" ? field("失败时", n.jsxs("select", {
        className: "dfy-select", "aria-label": "失败时", value: onError,
        onChange: (event) => {
          const next = event.target.value === "retry" ? "retry" : "stop";
          setOnError(next);
          window.__hubUpdateNode(node.id, (item) => { item.onError = next; }).catch((err) => setError(err.message || "没有保存"));
        },
        children: [n.jsx("option", { value: "stop", children: "终止流程并提示" }), n.jsx("option", { value: "retry", children: "自动重试 2 次" })],
      })) : null,
      outlets.length ? field("下一步", n.jsx("div", { children: outletRows })) : null,
      error ? n.jsx("p", { className: "dfy-error", role: "alert", children: error }) : null,
      n.jsxs("div", { className: "dfy-actions", style: { display: "flex", gap: 8 }, children: [
        HUB_NO_TRY[type] ? null : n.jsx("button", { type: "button", className: "dfy-secondary", onClick: () => window.__hubTryStep && window.__hubTryStep(node), children: "试这一步" }),
        n.jsx("button", { type: "button", className: "dfy-secondary", onClick: () => window.__hubDeleteNode(node.id).catch((err) => setError(err.message || "没有删除")), children: "删除节点" }),
      ] }),
    ] }),
  ] });
}
window.HubNodePanel = HubNodePanel;
window.HubLlmPanel = HubLlmPanel;

window.hubGuestPage = hubGuestPage;

function hubStartAnswerControl(field, value, write) {
  const label = field.label || field.key;
  if (field.type === "file" || field.type === "file-list" || field.type === "json_object") {
    return n.jsx("p", { className: "faint", children: label + " 请到编排里调试" });
  }
  if (field.type === "checkbox") {
    return n.jsxs("label", { children: [
      n.jsx("input", { type: "checkbox", checked: value === "true", "aria-label": label, onChange: (event) => write(field.key, event.target.checked ? "true" : "false") }),
      " " + label + (field.required ? "（必填）" : ""),
    ] });
  }
  if (field.type === "select") {
    return n.jsxs("label", { className: "faint", children: [
      label + (field.required ? "（必填）" : ""),
      n.jsxs("select", { className: "select sm", "aria-label": label, value: value || "", onChange: (event) => write(field.key, event.target.value), children: [
        n.jsx("option", { value: "", children: field.placeholder || "请选择" }),
      ].concat((field.options || []).map((option) => n.jsx("option", { value: option, children: option }, option))) }),
    ] });
  }
  if (field.type === "textarea") {
    return n.jsxs("label", { className: "faint", children: [
      label + (field.required ? "（必填）" : ""),
      n.jsx("textarea", { className: "textarea", "aria-label": label, placeholder: field.placeholder || "", value: value || "", style: { minHeight: 64 }, onChange: (event) => write(field.key, event.target.value) }),
    ] });
  }
  return n.jsxs("label", { className: "faint", children: [
    label + (field.required ? "（必填）" : ""),
    n.jsx("input", { className: "input sm", "aria-label": label, placeholder: field.placeholder || "", value: value || "", onChange: (event) => write(field.key, event.target.value) }),
  ] });
}

function HubStartAnswers({ app }) {
  const [fields, setFields] = k.useState([]);
  const [values, setValues] = k.useState({});
  k.useEffect(() => {
    let alive = true;
    if (!app || app.type !== "chatflow") {
      setFields([]);
      return undefined;
    }
    hubApi("GET", "/apps/" + encodeURIComponent(app.id) + "/draft").then((loaded) => {
      if (!alive) return;
      const nodes = (((loaded.draft || {}).flow || {}).nodes) || [];
      const start = nodes.find((node) => node.type === "start");
      const list = ((start && start.config && start.config.fields) || []).filter((field) => !field.hidden);
      const initial = {};
      list.forEach((field) => {
        if (field.type === "file" || field.type === "file-list" || field.type === "json_object") return;
        if (field.type === "checkbox") {
          if (field.defaultChecked === true) initial[field.key] = "true";
          else if (field.defaultChecked === false) initial[field.key] = "false";
        } else if (field.default != null && field.default !== "") initial[field.key] = String(field.default);
      });
      setFields(list);
      setValues(initial);
      window.__hubStartAnswers = window.__hubStartAnswers || {};
      window.__hubStartAnswers[app.id] = initial;
    }).catch(() => { if (alive) setFields([]); });
    return () => { alive = false; };
  }, [app && app.id, app && app.type]);
  if (!fields.length) return null;
  const write = (key, value) => {
    const next = { ...values, [key]: value };
    setValues(next);
    window.__hubStartAnswers = window.__hubStartAnswers || {};
    window.__hubStartAnswers[app.id] = next;
  };
  return n.jsxs("div", { style: { padding: "8px 16px 0", display: "flex", flexDirection: "column", gap: 8 }, children: [
    n.jsx("div", { className: "faint", children: "开始前填写" }),
  ].concat(fields.map((field) => hubStartAnswerControl(field, values[field.key] || "", write))) });
}

window.__hubStartForm = HubStartAnswers;

// ---------- 原生应用 DSL 导入（应用列表）与导出（应用编辑页） ----------

function hubDslCollectBindings(mask) {
  const bindings = {};
  mask.querySelectorAll("select[data-bind-kind]").forEach((sel) => {
    const kind = sel.getAttribute("data-bind-kind");
    const alias = sel.getAttribute("data-bind-alias");
    const val = (sel.value || "").trim();
    if (kind && alias && val) {
      bindings[kind] = bindings[kind] || {};
      bindings[kind][alias] = val;
    }
  });
  return bindings;
}

async function hubDslPost(path, { file, yaml, targetAppId, expectedFingerprint, bindings }) {
  let res;
  if (file) {
    const fd = new FormData();
    fd.append("file", file);
    if (targetAppId) fd.append("targetAppId", targetAppId);
    if (expectedFingerprint) fd.append("expectedFingerprint", expectedFingerprint);
    if (bindings && Object.keys(bindings).length) fd.append("bindings", JSON.stringify(bindings));
    fd.append("autoLayout", "true");
    res = await fetch("/api" + path, { method: "POST", credentials: "same-origin", body: fd });
  } else {
    const body = { yaml: yaml || "", autoLayout: true };
    if (targetAppId) body.targetAppId = targetAppId;
    if (expectedFingerprint) body.expectedFingerprint = expectedFingerprint;
    if (bindings && Object.keys(bindings).length) body.bindings = bindings;
    res = await fetch("/api" + path, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  }
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

window.__hubImportApp = (go) => {
  const editableApps = (typeof an !== "undefined" ? an : []).filter((item) => item.type === "chatflow" || item.type === "workflow");
  const appOpts = editableApps.map((item) => '<option value="' + hubEsc(item.id) + '">' + hubEsc(item.name + "（" + item.type + "）") + "</option>").join("");
  const mask = hubMask(
    '<div class="row" style="margin-bottom:12px"><h2 class="grow">导入原生应用（YAML / 应用包）</h2><button type="button" class="btn sm ghost" data-act="close">关闭</button></div>' +
    '<p class="faint" style="margin:0 0 12px">仅支持知枢原生格式（<code>zhishu.app/v1</code>）的 Chatflow 与 Workflow。导入默认新建未发布草稿，不自动执行或发布。</p>' +
    '<div class="col" style="gap:10px">' +
      '<label><span>选择文件（.yaml / .yml / .zip）</span><input type="file" class="input" accept=".yaml,.yml,.zip" data-dsl-file /></label>' +
      '<label><span>或直接粘贴 app.yaml 内容</span><textarea class="textarea mono" rows="7" data-dsl-yaml placeholder="formatVersion: zhishu.app/v1&#10;app:&#10;  name: ..."></textarea></label>' +
      '<div class="row" style="gap:12px;align-items:center">' +
        '<label class="row" style="gap:6px"><input type="radio" name="dslMode" value="create" checked /> 新建未发布草稿</label>' +
        '<label class="row" style="gap:6px"><input type="radio" name="dslMode" value="update" /> 更新已有应用</label>' +
        '<select class="select" data-dsl-target style="display:none;max-width:260px">' + (appOpts || '<option value="">（暂无可更新的画布应用）</option>') + "</select>" +
      "</div>" +
      '<div data-dsl-preview style="margin-top:4px"></div>' +
      '<div class="hub-form-actions">' +
        '<button type="button" class="btn" data-act="preview">预检与预览</button>' +
        '<button type="button" class="btn primary" data-act="commit" disabled>确认导入</button>' +
      "</div>" +
    "</div>"
  );

  const fileInput = mask.querySelector("[data-dsl-file]");
  const yamlInput = mask.querySelector("[data-dsl-yaml]");
  const targetSel = mask.querySelector("[data-dsl-target]");
  const previewBox = mask.querySelector("[data-dsl-preview]");
  const previewBtn = mask.querySelector("[data-act=preview]");
  const commitBtn = mask.querySelector("[data-act=commit]");
  let lastPreview = null;

  const currentMode = () => {
    const checked = mask.querySelector('input[name="dslMode"]:checked');
    return checked ? checked.value : "create";
  };

  mask.querySelectorAll('input[name="dslMode"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      targetSel.style.display = currentMode() === "update" ? "" : "none";
      commitBtn.disabled = true;
    });
  });

  const renderPreview = (data) => {
    lastPreview = data;
    const diags = data.diagnostics || [];
    const bindings = data.bindings || [];
    const diff = data.diff || [];
    const accessible = data.accessibleResources || {};
    const app = data.app;
    const parts = [];
    if (app) {
      parts.push(
        '<div class="card pad" style="margin-bottom:8px">' +
          '<div class="row" style="gap:8px;flex-wrap:wrap">' +
            "<strong>" + hubEsc(app.name) + "</strong>" +
            '<span class="faint">' + hubEsc(app.type) + " · " + (app.nodeCount || 0) + " 个节点 · " + (app.edgeCount || 0) + " 条连线</span>" +
            (data.layout && data.layout.applied ? '<span style="color:#0e9384">已自动排版 ' + (data.layout.laidOutNodeIds || []).length + " 个节点</span>" : "") +
          "</div>" +
        "</div>"
      );
    }
    if (bindings.length) {
      const kindLabels = { models: "模型", knowledgeBases: "知识库", tools: "工具", subapps: "子应用" };
      const rows = bindings.map((b) => {
        const opts = (accessible[b.kind] || []).map((item) => {
          const sel = item.id === b.resolvedId ? " selected" : "";
          return '<option value="' + hubEsc(item.id) + '"' + sel + ">" + hubEsc(item.name + "（" + item.id.slice(0, 8) + "）") + "</option>";
        }).join("");
        const statusColor = b.status === "bound" ? "#12b76a" : "#f04438";
        return (
          '<div class="row" style="gap:8px;align-items:center;margin:6px 0">' +
            '<span style="min-width:130px">' + hubEsc((kindLabels[b.kind] || b.kind) + "：" + b.ref) + "</span>" +
            '<span style="color:' + statusColor + ';min-width:64px">' + hubEsc(b.status === "bound" ? "已匹配" : "需绑定") + "</span>" +
            '<select class="select sm" data-bind-kind="' + hubEsc(b.kind) + '" data-bind-alias="' + hubEsc(b.alias) + '">' +
              '<option value="">-- 请选择目标资源 --</option>' + opts +
            "</select>" +
          "</div>"
        );
      }).join("");
      parts.push('<div class="card pad" style="margin-bottom:8px"><strong>资源绑定</strong>' + rows + "</div>");
    }
    if (diff.length) {
      const rows = diff.slice(0, 20).map((d) =>
        '<div style="font-size:12px;margin:4px 0"><strong>' + hubEsc(d.label) + "</strong>：" + hubEsc(d.before) + " → " + hubEsc(d.after) + "</div>"
      ).join("");
      parts.push('<div class="card pad" style="margin-bottom:8px"><strong>变更差异（' + diff.length + " 项）</strong>" + rows + "</div>");
    }
    if (diags.length) {
      const rows = diags.map((d) => {
        const color = d.level === "error" ? "#f04438" : "#f79009";
        const where = [d.nodeId ? "节点:" + d.nodeId : "", d.path || ""].filter(Boolean).join(" · ");
        return (
          '<div style="font-size:12px;margin:4px 0;color:' + color + '">' +
            "[" + hubEsc(d.level) + "] " + (where ? "(" + hubEsc(where) + ") " : "") + hubEsc(d.message) +
            (d.hint ? '<div class="faint">' + hubEsc("提示：" + d.hint) + "</div>" : "") +
          "</div>"
        );
      }).join("");
      parts.push('<div class="card pad" style="margin-bottom:8px"><strong>检查诊断</strong>' + rows + "</div>");
    } else if (data.ok) {
      parts.push('<div style="color:#12b76a;font-size:13px;margin:6px 0">预检通过，可以导入为草稿。</div>');
    }
    previewBox.innerHTML = parts.join("");
    commitBtn.disabled = !data.ok;
  };

  const runPreview = async () => {
    const file = fileInput.files && fileInput.files[0];
    const yaml = yamlInput.value;
    if (!file && !yaml.trim()) {
      previewBox.innerHTML = '<div style="color:#f04438">请先选择 YAML/ZIP 文件或粘贴 app.yaml 内容</div>';
      commitBtn.disabled = true;
      return;
    }
    previewBtn.disabled = true;
    previewBox.innerHTML = '<div class="faint">正在预检与解析资源…</div>';
    try {
      const targetAppId = currentMode() === "update" ? (targetSel.value || "") : "";
      const bindings = hubDslCollectBindings(mask);
      const { status, data } = await hubDslPost("/dsl/preview", { file, yaml, targetAppId, bindings });
      if (status >= 400 && !data.diagnostics) {
        previewBox.innerHTML = '<div style="color:#f04438">' + hubEsc(data.detail || "预检失败") + "</div>";
        commitBtn.disabled = true;
      } else {
        renderPreview(data);
      }
    } catch (err) {
      previewBox.innerHTML = '<div style="color:#f04438">' + hubEsc(err.message || "预检失败") + "</div>";
      commitBtn.disabled = true;
    } finally {
      previewBtn.disabled = false;
    }
  };

  previewBtn.onclick = runPreview;
  commitBtn.onclick = async () => {
    const file = fileInput.files && fileInput.files[0];
    const yaml = yamlInput.value;
    const targetAppId = currentMode() === "update" ? (targetSel.value || "") : "";
    const expectedFingerprint = targetAppId && lastPreview && lastPreview.target ? lastPreview.target.draftFingerprint : "";
    const bindings = hubDslCollectBindings(mask);
    commitBtn.disabled = true;
    try {
      const { status, data } = await hubDslPost("/dsl/import", { file, yaml, targetAppId, expectedFingerprint, bindings });
      if (status >= 400 || !data.ok) {
        renderPreview(data.diagnostics ? data : { ok: false, diagnostics: [{ level: "error", message: data.detail || "导入失败" }] });
        return;
      }
      if (data.app) {
        hubApplyApp(data.app);
        await hubRememberPrompt(data.app.id);
        hubCloseMask();
        if (typeof go === "function") go("/apps/" + data.app.id);
        else location.hash = "#/apps/" + data.app.id;
      }
    } catch (err) {
      previewBox.innerHTML = '<div style="color:#f04438">' + hubEsc(err.message || "导入失败") + "</div>";
      commitBtn.disabled = false;
    }
  };
};

window.__hubExportApp = (app, toast) => {
  const mask = hubMask(
    '<div class="row" style="margin-bottom:12px"><h2 class="grow">导出原生应用</h2><button type="button" class="btn sm ghost" data-act="close">关闭</button></div>' +
    '<p class="faint" style="margin:0 0 14px">将当前「' + hubEsc(app.name || app.id) + "」草稿导出为知枢原生格式（自动转为资源别名，不含密钥、运行记录与知识库原文）。</p>" +
    '<div class="row" style="gap:10px">' +
      '<button type="button" class="btn primary" data-act="export-yaml">导出单文件 YAML（app.yaml）</button>' +
      '<button type="button" class="btn" data-act="export-zip">导出应用包 ZIP（.zip）</button>' +
    "</div>" +
    '<div data-exp-msg style="margin-top:10px;font-size:13px"></div>'
  );
  const msg = mask.querySelector("[data-exp-msg]");
  const download = async (fmt) => {
    msg.textContent = "正在生成导出文件…";
    try {
      const res = await fetch("/api/apps/" + encodeURIComponent(app.id) + "/export?format=" + encodeURIComponent(fmt), {
        credentials: "same-origin",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        msg.style.color = "#f04438";
        msg.textContent = err.detail || "导出失败";
        return;
      }
      const blob = await res.blob();
      const rawName = res.headers.get("X-Export-Filename");
      const filename = rawName ? decodeURIComponent(rawName) : (app.name || app.id) + (fmt === "zip" ? ".zhishu-app.zip" : ".app.yaml");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      hubCloseMask();
      if (toast) toast("已导出 " + filename);
    } catch (err) {
      msg.style.color = "#f04438";
      msg.textContent = err.message || "导出失败";
    }
  };
  mask.querySelector("[data-act=export-yaml]").onclick = () => download("yaml");
  mask.querySelector("[data-act=export-zip]").onclick = () => download("zip");
};

window.__hub = {
  React: k, jsx: n,
  hubApi, hubTry, hubShort, hubId, hubMutateFlow, hubModels, hubApplyApp, hubToApp,
  hubCleanStartFields, hubStartFieldRenames, hubRenameStartFieldRefs, hubClearStartFieldRefs, hubStartFieldUsed,
  hubUpstream, hubNodeOutputs, hubStartOutputType, hubSystemVarChoices, hubVarChoices,
  hubReplacePlaceholder, hubDefaultConfig, hubUniqueTitle, hubScheduleLine,
  hubOutletsOf, hubOutletIds, hubOutletLabels, hubCanvasHandle, hubWorkflowCanvas,
  hubMask, hubCloseMask, hubLlmLine, hubGlyph, hubSwitch, flowTargets,
  HUB_ENTRY_KIND, HUB_ENTRY_TITLE, HUB_OWN_PANEL, HUB_NO_TRY, HUB_OPS, HUB_FLOW_KIND, HUB_KIND,
  getApps: () => (typeof an !== "undefined" ? an : []),
  getTools: () => (typeof ya !== "undefined" ? ya : []),
  hubToTool,
  getId: () => (typeof Id !== "undefined" ? Id : []),
  getHl: () => (typeof hl !== "undefined" ? hl : {}),
  useParams: () => xl(),
  useNavigate: () => Zt(),
  useToast: () => Je(),
  renderShell: () => hubRenderShell(),
};

hubBoot();
