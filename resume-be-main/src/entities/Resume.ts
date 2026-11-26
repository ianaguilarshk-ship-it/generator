import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { User } from './User';

@Entity()
export class Resume {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  jobLink!: string;

  @Column('text')
  jobDescription!: string;

  @Column()
  docxFileName!: string;

  @Column()
  descriptionFileName!: string;

  @ManyToOne(() => User)
  @JoinColumn()
  user!: User;

  @CreateDateColumn()
  createdAt!: Date;
} 