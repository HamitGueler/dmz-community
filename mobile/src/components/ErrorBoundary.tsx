import React from 'react';
import { Text, View } from 'react-native';
import { reportError } from '../data/errorReport';

/** Letzte Sicherung: ein Darstellungsfehler zeigt eine Meldung statt eines weißen Bildschirms. */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error) { console.error('Darstellungsfehler', error); reportError(error, 'Darstellung'); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <View accessibilityRole="alert" style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: '#FAFBF9' }}>
        <Text style={{ fontSize: 18, fontWeight: '600', color: '#222C33', textAlign: 'center' }}>Etwas ist schiefgelaufen.</Text>
        <Text style={{ marginTop: 8, color: '#566670', textAlign: 'center' }}>Bitte die App schließen und neu öffnen.</Text>
      </View>
    );
  }
}
