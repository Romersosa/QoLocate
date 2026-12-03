import api from './api';

type Wrapped<T> = {data: T; success: boolean; message?: string};

export type MyComment = {
  id: string;
  city_id: string;
  comment: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
};

export const feedbackService = {
  async submitComment(cityId: string, comment: string): Promise<MyComment> {
    const res = await api.post<Wrapped<MyComment>>('/feedback/comments', {
      city_id: cityId,
      comment,
    });
    return res.data.data;
  },

  async getMyComments(cityId: string): Promise<MyComment[]> {
    const res = await api.get<Wrapped<MyComment[]>>(
      `/feedback/comments/mine/${cityId}`,
    );
    return res.data.data;
  },
};
