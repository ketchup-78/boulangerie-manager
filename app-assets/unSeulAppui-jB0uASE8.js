function e(t){let n=!1;return async function(...u){if(!n){n=!0;try{return await t.apply(this,u)}finally{n=!1}}}}export{e as u};
