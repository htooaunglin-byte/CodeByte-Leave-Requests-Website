import { Component, type ReactNode } from 'react';
/** A failed page chunk must not leave the whole authenticated workspace blank. */
export default class PageLoadBoundary extends Component<{children:ReactNode},{failed:boolean}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){return this.state.failed?<div className="cb-page cb-load-error" role="alert"><h1>Could not open this page</h1><p>Check your connection or refresh to load the latest website version.</p><button type="button" className="cb-primary cb-overview-action" onClick={()=>window.location.reload()}>Refresh page</button></div>:this.props.children;}
}
