
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ArrowRight, Calendar, FileText, Users, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface SessionRelationshipDisplayProps {
  currentSession: any;
  baselineSession?: any;
  followUpSessions?: any[];
  patientName: string;
  onSessionClick?: (sessionId: string) => void;
}

export const SessionRelationshipDisplay: React.FC<SessionRelationshipDisplayProps> = ({
  currentSession,
  baselineSession,
  followUpSessions = [],
  patientName,
  onSessionClick
}) => {
  const navigate = useNavigate();

  const handleSessionClick = (sessionId: string) => {
    if (onSessionClick) {
      onSessionClick(sessionId);
    } else {
      navigate(`/doctor/session/${sessionId}`);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'default';
      case 'active': return 'secondary';
      default: return 'outline';
    }
  };

  // If current session is baseline, show follow-ups
  if (currentSession.session_type === 'baseline') {
    return (
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="w-5 h-5" />
            Session Timeline for {patientName}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* Current Baseline Session */}
            <div className="flex items-center justify-between p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                <div>
                  <p className="font-medium text-blue-900">Baseline Session (Current)</p>
                  <p className="text-sm text-blue-700">
                    {formatDate(currentSession.session_date)}
                  </p>
                </div>
              </div>
              <Badge variant={getStatusColor(currentSession.session_status)}>
                {currentSession.session_status}
              </Badge>
            </div>

            {/* Follow-up Sessions */}
            {followUpSessions.length > 0 && (
              <div className="space-y-2">
                <h4 className="font-medium text-gray-900 flex items-center gap-2">
                  <ArrowRight className="w-4 h-4" />
                  Follow-up Sessions ({followUpSessions.length})
                </h4>
                {followUpSessions.map((followUp, index) => (
                  <div
                    key={followUp.id}
                    className="flex items-center justify-between p-3 bg-gray-50 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-100 transition-colors"
                    onClick={() => handleSessionClick(followUp.id)}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 bg-gray-400 rounded-full"></div>
                      <div>
                        <p className="font-medium text-gray-900">
                          Follow-up {index + 1}
                        </p>
                        <p className="text-sm text-gray-600">
                          {formatDate(followUp.session_date)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={getStatusColor(followUp.session_status)}>
                        {followUp.session_status}
                      </Badge>
                      <Button variant="ghost" size="sm">
                        View
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* No follow-ups message */}
            {followUpSessions.length === 0 && (
              <div className="p-4 bg-gray-50 border border-gray-200 rounded-lg text-center">
                <Clock className="w-8 h-8 mx-auto mb-2 text-gray-400" />
                <p className="text-gray-600">No follow-up sessions yet</p>
                <p className="text-sm text-gray-500">
                  Follow-up sessions will appear here when created
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  // If current session is follow-up, show baseline connection
  if (currentSession.session_type === 'follow_up' && baselineSession) {
    return (
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="w-5 h-5" />
            Follow-up Session Context
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* Baseline Session Reference */}
            <div
              className="flex items-center justify-between p-4 bg-blue-50 border border-blue-200 rounded-lg cursor-pointer hover:bg-blue-100 transition-colors"
              onClick={() => handleSessionClick(baselineSession.id)}
            >
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                <div>
                  <p className="font-medium text-blue-900">Baseline Session</p>
                  <p className="text-sm text-blue-700">
                    {formatDate(baselineSession.session_date)}
                  </p>
                  {baselineSession.session_notes && (
                    <p className="text-xs text-blue-600 mt-1">
                      {baselineSession.session_notes.substring(0, 50)}...
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="default">Baseline</Badge>
                <Button variant="ghost" size="sm">
                  View Baseline
                </Button>
              </div>
            </div>

            {/* Current Follow-up */}
            <div className="flex items-center gap-3 p-4 bg-green-50 border border-green-200 rounded-lg">
              <ArrowRight className="w-4 h-4 text-green-600" />
              <div className="flex-1">
                <p className="font-medium text-green-900">Current Follow-up Session</p>
                <p className="text-sm text-green-700">
                  {formatDate(currentSession.session_date)}
                </p>
                {currentSession.session_notes && (
                  <p className="text-xs text-green-600 mt-1">
                    {currentSession.session_notes}
                  </p>
                )}
              </div>
              <Badge variant={getStatusColor(currentSession.session_status)}>
                {currentSession.session_status}
              </Badge>
            </div>

            {/* Progress Indicator */}
            <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600">Progress Timeline</span>
                <span className="text-gray-500">
                  {Math.round((new Date(currentSession.session_date).getTime() - new Date(baselineSession.session_date).getTime()) / (1000 * 60 * 60 * 24))} days since baseline
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return null;
};
