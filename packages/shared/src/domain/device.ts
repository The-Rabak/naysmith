export const EnrollmentStatus = {
  NOT_ENROLLED: 'NOT_ENROLLED',
  ENROLLING: 'ENROLLING',
  ENROLLED: 'ENROLLED',
} as const;
export type EnrollmentStatus = (typeof EnrollmentStatus)[keyof typeof EnrollmentStatus];

export interface Device {
  id: string;
  userId: string;
  name: string;
  platform: string;
  enrollmentStatus: EnrollmentStatus;
  enrollmentSamples: number;
  lastEnrolledAt: Date | null;
  registeredAt: Date;
  deregisteredAt: Date | null;
}
