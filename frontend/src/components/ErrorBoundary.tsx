import { Component, type ReactNode } from 'react';
import { Button } from './ui/button';

export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="mx-auto mt-24 max-w-md space-y-3 rounded-xl border bg-card p-6 text-center">
        <h1 className="text-lg font-semibold">Something went wrong</h1>
        <p className="text-sm text-muted-foreground">The page hit an unexpected error. Your data is safe.</p>
        <Button onClick={() => { this.setState({ error: null }); location.reload(); }}>Reload</Button>
      </div>
    );
  }
}
