import { Card } from '../../shared/components/ui/Card';
import ChatPanel from '../../shared/components/chat/ChatPanel';

export default function ChatPage() {
  return (
    <Card className="flex h-[calc(100dvh-11rem)] min-h-[24rem] sm:h-[calc(100dvh-12rem)] flex-col overflow-hidden">
      <ChatPanel className="flex-1" />
    </Card>
  );
}
