export interface IEventInput {
  title: string;
  description: string;
  category: string;
  date: string;
  location: string;
  total_seats: number;
  price: number;
}

export interface IUpdateEventInput {
  title?: string | undefined;
  description?: string | undefined;
  category?: string | undefined;
  date?: string | undefined;
  location?: string | undefined;
  total_seats?: number | undefined;
  price?: number | undefined;
}
