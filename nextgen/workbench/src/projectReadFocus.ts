/** A delayed read may offer review without taking the user's newer focus. */
export type ProjectReviewFocus={document:Document;previous:Element}|null;

export function captureProjectReviewFocus(
 opener:HTMLElement|null,cancel:HTMLElement|null,original?:Element|null,
):ProjectReviewFocus{
 const document=opener?.ownerDocument??cancel?.ownerDocument;
 const previous=document?.activeElement;
 if(!document||!previous)return null;
 return previous===document.body||previous===document.documentElement||
  previous===opener||previous===cancel||previous===original?{document,previous}:null;
}

export function focusProjectReview(button:HTMLButtonElement|null,ownership?:ProjectReviewFocus){
 if(!button||ownership===null)return;
 if(ownership){
  const {document,previous}=ownership;
  const current=document.activeElement;
  // The cancel control may unmount before this effect. A different focused
  // control, including one chosen after the reply, still owns the keyboard.
  if(button.ownerDocument!==document||
   (current!==previous&&current!==document.body&&current!==document.documentElement))return;
 }
 button.focus({preventScroll:true});
}
