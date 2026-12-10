import { Card } from '../../components/common/Card';
import ChatPanel from '../../components/chat/ChatPanel';

export default function ChatPage() {
  return (
    <Card className="flex h-[calc(100dvh-11rem)] min-h-[24rem] sm:h-[calc(100dvh-12rem)] flex-col overflow-hidden">
      <ChatPanel className="flex-1" />
    </Card>
  );
}
