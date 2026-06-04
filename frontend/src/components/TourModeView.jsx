import { useState, useCallback, useEffect } from 'react';
import ChatWindow from './ChatWindow';
import RecordingArea from './RecordingArea';
import ConfirmationDialog from './ConfirmationDialog';
import ErrorBanner from './ErrorBanner';
import TourSelector from './TourSelector';
import TourStopSelector from './TourStopSelector';
import TourQuickActions from './TourQuickActions';
import TourNotesPanel from './TourNotesPanel';
import TourSummaryModal from './TourSummaryModal';
import { useSpeech } from '../hooks/useSpeech';
import {
  sendTourChatMessage,
  tourQuickAction,
  createTourNote,
  fetchTourTemplates,
  endTourSession,
} from '../services/apiClient';

let messageIdCounter = 0;
function nextId() {
  return `tour-msg-${Date.now()}-${++messageIdCounter}`;
}

export default function TourModeView() {
  const [tours, setTours] = useState([]);
  const [selectedTour, setSelectedTour] = useState(null);
  const [currentStop, setCurrentStop] = useState(null);
  const [sessionId, setSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [notes, setNotes] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [correctionPreview, setCorrectionPreview] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [currentSpeaker, setCurrentSpeaker] = useState('host');

  const {
    isRecording,
    transcript,
    isSTTSupported,
    isTTSSupported,
    startRecording,
    clearTranscript,
    speak,
  } = useSpeech();

  // Load tour templates on mount
  useEffect(() => {
    fetchTourTemplates()
      .then(setTours)
      .catch(() => setError('Không thể tải danh sách tour.'));
  }, []);

  const handleSelectTour = useCallback((tour) => {
    setSelectedTour(tour);
    setCurrentStop(tour.stops?.[0] || null);
  }, []);

  const handleSelectStop = useCallback((stop) => {
    setCurrentStop(stop);
  }, []);

  const handleStartHost = useCallback(() => {
    setCurrentSpeaker('host');
    startRecording('vi-VN');
  }, [startRecording]);

  const handleStartGuest = useCallback(() => {
    setCurrentSpeaker('guest');
    startRecording('en-US');
  }, [startRecording]);

  const handleSendTranscript = useCallback(async (text) => {
    if (!text.trim()) return;
    clearTranscript();
    setIsLoading(true);
    setError(null);

    const speaker = currentSpeaker;

    const userMsg = {
      id: nextId(),
      speaker,
      displayText: text,
      language: speaker === 'host' ? 'vi' : 'en',
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);

    try {
      const response = await sendTourChatMessage(
        speaker,
        text,
        sessionId,
        selectedTour?.name || '',
        currentStop?.name_vi || '',
        speaker === 'host' ? 'vi-VN' : 'en-US'
      );

      if (response.type === 'correction_preview') {
        // Remove premature user message
        setMessages((prev) => prev.filter((m) => m.id !== userMsg.id));
        setCorrectionPreview(response.correction);
        setIsLoading(false);
        return;
      }

      if (!sessionId && response.sessionId) {
        setSessionId(response.sessionId);
      }

      if (response.type === 'message') {
        setMessages((prev) => [
          ...prev,
          {
            id: nextId(),
            speaker: response.speaker || 'assistant',
            displayText: response.text,
            language: response.language || 'vi',
            timestamp: new Date().toISOString(),
          },
        ]);
        if (isTTSSupported && response.text) {
          speak(response.text, response.language === 'en' ? 'en-US' : 'vi-VN');
        }
      } else if (response.type === 'pending_action') {
        setConfirmAction({
          msgId: nextId(),
          toolName: response.action.toolName,
          arguments: response.action.arguments,
          confirmationText: response.action.confirmationText,
          sessionId: response.action.sessionId,
        });
      }
    } catch (err) {
      setError(`Lỗi: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  }, [currentSpeaker, sessionId, selectedTour, currentStop, clearTranscript, speak, isTTSSupported]);

  const handleQuickAction = useCallback(async (actionKey) => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await tourQuickAction(
        actionKey,
        sessionId,
        selectedTour?.name || '',
        currentStop?.name_vi || ''
      );

      if (!sessionId && response.sessionId) {
        setSessionId(response.sessionId);
      }

      if (response.type === 'message') {
        setMessages((prev) => [
          ...prev,
          {
            id: nextId(),
            speaker: 'assistant',
            displayText: response.text,
            language: response.language || 'en',
            timestamp: new Date().toISOString(),
          },
        ]);
        if (isTTSSupported && response.text) {
          speak(response.text, response.language === 'en' ? 'en-US' : 'vi-VN');
        }
      } else if (response.type === 'pending_action') {
        setConfirmAction({
          msgId: nextId(),
          toolName: response.action.toolName,
          arguments: response.action.arguments,
          confirmationText: response.action.confirmationText,
          sessionId: response.action.sessionId,
        });
      }
    } catch (err) {
      setError(`Lỗi: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  }, [sessionId, selectedTour, currentStop, speak, isTTSSupported]);

  const handleConfirmAction = useCallback(async (toolName, args) => {
    if (!confirmAction) return;

    const actionSessionId = confirmAction.sessionId;
    setConfirmAction(null);
    setIsLoading(true);
    setError(null);

    try {
      if (toolName === 'log_tour_note') {
        const result = await createTourNote(
          actionSessionId || sessionId,
          args.note_type,
          args.content,
          args.guest_id
        );
        if (result.success) {
          setNotes((prev) => [...prev, result.savedItem]);
          setMessages((prev) => [
            ...prev,
            {
              id: nextId(),
              speaker: 'system',
              displayText: `✅ ${result.message}`,
              language: 'vi',
              timestamp: new Date().toISOString(),
            },
          ]);
          if (isTTSSupported) speak(`✅ ${result.message}`, 'vi-VN');
        }
      } else if (toolName === 'end_tour_session') {
        setSummaryLoading(true);
        const result = await endTourSession(actionSessionId || sessionId, selectedTour?.name || '');
        if (result.success && result.summary) {
          setSummary(result.summary);
          setSessionId(null);
          setMessages((prev) => [
            ...prev,
            {
              id: nextId(),
              speaker: 'system',
              displayText: `✅ ${result.message}`,
              language: 'vi',
              timestamp: new Date().toISOString(),
            },
          ]);
          if (isTTSSupported) speak(`✅ ${result.message}`, 'vi-VN');
        }
        setSummaryLoading(false);
      }
    } catch (err) {
      setError(`Lỗi: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  }, [confirmAction, sessionId, selectedTour, speak, isTTSSupported]);

  const handleCancelAction = useCallback(() => {
    setConfirmAction(null);
  }, []);

  const handleSpeak = useCallback((text, language) => {
    speak(text, language === 'en' ? 'en-US' : 'vi-VN');
  }, [speak]);

  const handleRetry = useCallback(() => {
    clearTranscript();
    if (currentSpeaker === 'host') {
      startRecording('vi-VN');
    } else {
      startRecording('en-US');
    }
  }, [currentSpeaker, startRecording, clearTranscript]);

  const stops = selectedTour?.stops || [];

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Tour context header */}
      <div className="flex gap-3 p-3 bg-green-50 border-b border-green-200">
        <TourSelector
          tours={tours}
          selectedTourId={selectedTour?.id || ''}
          onSelect={handleSelectTour}
          disabled={isLoading || isRecording}
        />
        <TourStopSelector
          stops={stops}
          selectedStopId={currentStop?.id || ''}
          onSelect={handleSelectStop}
          disabled={isLoading || isRecording}
        />
      </div>

      {/* Quick actions */}
      <div className="px-3 py-2 bg-white border-b border-gray-200">
        <TourQuickActions
          onAction={handleQuickAction}
          disabled={isLoading || isRecording}
          hasSession={!!sessionId}
        />
      </div>

      {/* Tour conversation */}
      <ChatWindow
        messages={messages}
        onSpeak={handleSpeak}
        isTTSSupported={isTTSSupported}
        onActionConfirm={() => {}}
        onActionCancel={() => {}}
      />

      {/* Tour notes */}
      <div className="border-t border-gray-200 py-2 bg-gray-50">
        <TourNotesPanel notes={notes} />
      </div>

      {/* Recording area */}
      <RecordingArea
        isRecording={isRecording}
        transcript={transcript}
        onStartHost={handleStartHost}
        onStartGuest={handleStartGuest}
        onSend={handleSendTranscript}
        onRetry={handleRetry}
        isSTTSupported={isSTTSupported}
        isLoading={isLoading}
        onOpenSummary={() => {}}
        correctionPreview={correctionPreview}
        onSendCorrected={(normalizedText) => {
          setCorrectionPreview(null);
          handleSendTranscript(normalizedText);
        }}
        onDismissPreview={() => setCorrectionPreview(null)}
        onManualEdit={(editedText) => {
          setCorrectionPreview(null);
          handleSendTranscript(editedText);
        }}
        hostLabel="Chủ tour nói"
        guestLabel="Guest speaks"
        showSummaryButton={false}
      />

      {/* Confirmation dialog — reuses existing ConfirmationDialog */}
      <ConfirmationDialog
        action={confirmAction}
        onConfirm={handleConfirmAction}
        onCancel={handleCancelAction}
        isLoading={isLoading}
      />

      {/* Tour summary modal */}
      <TourSummaryModal
        summary={summary}
        isLoading={summaryLoading}
        onClose={() => setSummary(null)}
      />

      {/* Error banner */}
      <ErrorBanner error={error} onDismiss={() => setError(null)} />
    </div>
  );
}
