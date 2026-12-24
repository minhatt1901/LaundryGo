export type Role = 'CUSTOMER' | 'SHOP_OWNER' | 'SHIPPER';

export type Shift = 'MORNING' | 'AFTERNOON' | 'EVENING';

export type ServiceUnit = 'KG' | 'ITEM';

export type PaymentMethod = 'COD' | 'MOCK_QR';

export type PaymentStatus = 'UNPAID' | 'PAID';

export type OrderStatus =
  | 'PENDING_PICKUP'
  | 'PICKUP_ASSIGNED'
  | 'PICKED_UP'
  | 'WASHING'
  | 'READY_FOR_RETURN'
  | 'DELIVERING_RETURN'
  | 'COMPLETED'
  | 'CANCELLED';

export interface UserDto {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: Role;
  defaultAddress?: string | null;
  lat?: number | null;
  lng?: number | null;
  shopId?: string | null;
}

export interface AuthResponse {
  token: string;
  user: UserDto;
}

export interface ShopServiceDto {
  id: string;
  shopId: string;
  name: string;
  unit: ServiceUnit;
  price: number;
  minQuantity: number;
}

export interface TimeSlotDto {
  id: string;
  shopId: string;
  date: string;
  shift: Shift;
  maxSlots: number;
  bookedSlots: number;
  availableSlots: number;
}

export interface ReviewDto {
  id: string;
  orderId: string;
  customerId: string;
  shopId: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  customerName?: string;
}

export interface DiscoverShopItem {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  phone?: string;
  description?: string | null;
  isOpen: boolean;
  turnaroundHours: number;
  ratingAvg: number;
  ratingCount: number;
  distanceKm: number;
  minPrice: number;
  shippingFee: number;
  timeSlotId: string | null;
  maxSlots: number;
  bookedSlots: number;
  availableSlots: number;
  estimatedReturnAt: string;
}

export interface DiscoverResponse {
  date: string;
  shift: Shift;
  shops: DiscoverShopItem[];
  alternatives: DiscoverShopItem[];
}

export interface ShopDetailDto {
  shop: {
    id: string;
    ownerId: string;
    name: string;
    address: string;
    lat: number;
    lng: number;
    phone: string;
    description: string | null;
    isOpen: boolean;
    turnaroundHours: number;
    ratingAvg: number;
    ratingCount: number;
  };
  services: ShopServiceDto[];
  slots: TimeSlotDto[];
  reviews: ReviewDto[];
  alternatives: DiscoverShopItem[];
}

export interface OrderStatusHistoryDto {
  id: string;
  orderId: string;
  status: OrderStatus;
  actorId: string;
  note: string | null;
  createdAt: string;
}

export interface OrderDto {
  id: string;
  code: string;
  customerId: string;
  shopId: string;
  timeSlotId: string;
  serviceId: string;
  pickupAddress: string;
  pickupLat: number;
  pickupLng: number;
  distanceKm: number;
  estimatedWeightKg: number;
  actualWeightKg: number | null;
  unitPrice: number;
  shippingFee: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  pickupNote: string | null;
  pickupShipperId: string | null;
  returnShipperId: string | null;
  estimatedReturnAt: string | null;
  createdAt: string;
  updatedAt: string;
  shop?: {
    id: string;
    name: string;
    address: string;
    phone?: string;
    lat?: number;
    lng?: number;
  };
  service?: ShopServiceDto;
  timeSlot?: TimeSlotDto;
  customer?: Pick<UserDto, 'id' | 'fullName' | 'phone'>;
  history?: OrderStatusHistoryDto[];
  review?: ReviewDto | null;
}

export interface SlotUpdatedEvent {
  shopId: string;
  timeSlotId: string;
  date: string;
  shift: Shift;
  availableSlots: number;
  maxSlots: number;
}

export interface OrderStatusChangedEvent {
  orderId: string;
  status: OrderStatus;
  actualWeightKg: number | null;
  totalAmount: number;
  paymentStatus?: PaymentStatus;
  updatedAt: string;
}

export interface ShipperJobAvailableEvent {
  orderId: string;
  code: string;
  jobType: 'PICKUP' | 'RETURN';
  shopName: string;
  pickupAddress: string;
  distanceKm: number;
  shippingFee: number;
}
