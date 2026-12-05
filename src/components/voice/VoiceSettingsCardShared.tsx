import React from 'react';
import { Mic, Volume2, Zap, HelpCircle, Timer, Hand } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { useVoiceNavigation } from '@/contexts/VoiceNavigationContext';

export function VoiceSettingsCardShared() {
  const {
    settings,
    updateSettings,
    isSupported,
    state,
    speak,
    triggerListening,
    setShowOverlay,
    getCommandsByCategory,
  } = useVoiceNavigation();

  const commands = getCommandsByCategory();

  if (!isSupported) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Mic className="h-5 w-5" />Voice Control</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-6 text-muted-foreground">
            <p>Voice control is not supported in your browser.</p>
            <p className="text-sm mt-2">Try using Chrome, Edge, or Safari.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const silenceOptions = [
    { value: 1000, label: '1 second (fast)' },
    { value: 1500, label: '1.5 seconds (default)' },
    { value: 2000, label: '2 seconds' },
    { value: 2500, label: '2.5 seconds' },
    { value: 3000, label: '3 seconds (slow)' },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Mic className="h-5 w-5" />
          Voice Control
          {settings.enabled && (
            <Badge variant="outline" className="ml-2 text-scoring-excellent border-scoring-excellent">Active</Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="voice-enabled" className="text-base">Enable Voice Control</Label>
            <p className="text-sm text-muted-foreground">Use voice commands to navigate the app</p>
          </div>
          <Switch id="voice-enabled" checked={settings.enabled} onCheckedChange={(checked) => updateSettings({ enabled: checked })} />
        </div>

        <Separator />

        <div className="space-y-2">
          <Label>Wake Word</Label>
          <Select value={settings.wakeWord} onValueChange={(v) => updateSettings({ wakeWord: v })} disabled={!settings.enabled || settings.pushToTalk}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="hey medikno">Hey Medikno</SelectItem>
              <SelectItem value="ok doctor">OK Doctor</SelectItem>
              <SelectItem value="hey doctor">Hey Doctor</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="push-to-talk" className="text-base flex items-center gap-2"><Hand className="h-4 w-4" />Push-to-Talk Mode</Label>
            <p className="text-sm text-muted-foreground">Hold the mic button instead of wake word</p>
          </div>
          <Switch id="push-to-talk" checked={settings.pushToTalk} onCheckedChange={(checked) => updateSettings({ pushToTalk: checked })} disabled={!settings.enabled} />
        </div>

        <div className="space-y-2">
          <Label className="flex items-center gap-2"><Timer className="h-4 w-4" />Silence Detection</Label>
          <Select value={settings.silenceThreshold.toString()} onValueChange={(v) => updateSettings({ silenceThreshold: parseInt(v) })} disabled={!settings.enabled}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {silenceOptions.map(o => <SelectItem key={o.value} value={o.value.toString()}>{o.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="voice-confirmation" className="text-base">Voice Confirmation</Label>
            <p className="text-sm text-muted-foreground">Speak back after commands</p>
          </div>
          <Switch id="voice-confirmation" checked={settings.confirmationEnabled} onCheckedChange={(checked) => updateSettings({ confirmationEnabled: checked })} disabled={!settings.enabled} />
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label className="flex items-center gap-2"><Volume2 className="h-4 w-4" />Volume</Label>
            <span className="text-sm text-muted-foreground">{Math.round(settings.volume * 100)}%</span>
          </div>
          <Slider value={[settings.volume]} onValueChange={([v]) => updateSettings({ volume: v })} min={0} max={1} step={0.1} disabled={!settings.enabled} />
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label className="flex items-center gap-2"><Zap className="h-4 w-4" />Speech Rate</Label>
            <span className="text-sm text-muted-foreground">{settings.speechRate}x</span>
          </div>
          <Slider value={[settings.speechRate]} onValueChange={([v]) => updateSettings({ speechRate: v })} min={0.5} max={2} step={0.1} disabled={!settings.enabled} />
        </div>

        <Separator />

        <div className="flex gap-2">
          <Button variant="outline" onClick={() => speak("Voice control is working correctly.")} disabled={!settings.enabled} className="flex-1">
            <Volume2 className="h-4 w-4 mr-2" />Test Voice
          </Button>
          <Button variant="outline" onClick={() => triggerListening()} disabled={!settings.enabled || state !== 'idle'} className="flex-1">
            <Mic className="h-4 w-4 mr-2" />Trigger Manually
          </Button>
        </div>

        <Button variant="ghost" className="w-full" onClick={() => setShowOverlay(true)}>
          <HelpCircle className="h-4 w-4 mr-2" />
          View All Commands ({commands.navigation.length + commands.actions.length + commands.scroll.length})
        </Button>
      </CardContent>
    </Card>
  );
}
