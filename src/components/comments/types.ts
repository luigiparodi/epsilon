export interface CommentViewer {
  id: string;
  displayName: string;
  role: 'admin' | 'member';
  verified: boolean;
}
