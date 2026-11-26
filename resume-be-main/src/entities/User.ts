import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, BeforeInsert } from 'typeorm';
import * as bcrypt from 'bcryptjs';

export interface WorkExperience {
  companyName: string;
  workLocation?: string;
  workStartDate: string;
  workEndDate: string;
}

export interface EducationEntry {
  institution: string;
  educationStartDate: string;
  educationEndDate: string;
}

@Entity()
export class User {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ unique: true })
  email!: string;

  @Column()
  password!: string;

  @Column()
  firstName!: string;

  @Column()
  lastName!: string;

  @Column({ nullable: true })
  phone?: string;

  @Column({ nullable: true })
  address?: string;

  @Column({ type: 'date', nullable: true })
  birthday?: Date;

  @Column({ type: 'jsonb', nullable: true })
  workExperiences?: WorkExperience[];

  /** @deprecated Prefer educationEntries; kept for legacy rows and backwards-compatible reads */
  @Column({ type: 'jsonb', nullable: true })
  universityNames?: string[];

  @Column({ type: 'jsonb', nullable: true })
  educationEntries?: EducationEntry[];

  @Column({ type: 'jsonb', nullable: true })
  languages?: string[];

  @Column({ default: false })
  allowed!: boolean;

  @Column({ default: 'user' })
  role!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @BeforeInsert()
  async hashPassword() {
    this.password = await bcrypt.hash(this.password, 10);
  }

  async validatePassword(password: string): Promise<boolean> {
    return bcrypt.compare(password, this.password);
  }
} 