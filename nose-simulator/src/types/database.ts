/**
 * Supabase数据库类型定义
 */

export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          email: string;
          name: string;
          avatar_url: string | null;
          provider: 'google' | 'apple' | 'email';
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          email: string;
          name: string;
          avatar_url?: string | null;
          provider: 'google' | 'apple' | 'email';
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          name?: string;
          avatar_url?: string | null;
          provider?: 'google' | 'apple' | 'email';
          created_at?: string;
          updated_at?: string;
        };
      };
      user_sessions: {
        Row: {
          id: string;
          user_id: string;
          session_token: string;
          expires_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          session_token: string;
          expires_at: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          session_token?: string;
          expires_at?: string;
          created_at?: string;
        };
      };
      simulation_records: {
        Row: {
          id: string;
          user_id: string;
          original_image_id: string;
          result_image_id: string | null;
          simulation_type: 'nose_reshape' | 'nose_reduction' | 'nose_augmentation';
          parameters: any;
          status: 'pending' | 'processing' | 'completed' | 'failed';
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          original_image_id: string;
          result_image_id?: string | null;
          simulation_type: 'nose_reshape' | 'nose_reduction' | 'nose_augmentation';
          parameters: any;
          status?: 'pending' | 'processing' | 'completed' | 'failed';
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          original_image_id?: string;
          result_image_id?: string | null;
          simulation_type?: 'nose_reshape' | 'nose_reduction' | 'nose_augmentation';
          parameters?: any;
          status?: 'pending' | 'processing' | 'completed' | 'failed';
          created_at?: string;
          updated_at?: string;
        };
      };
      generation_logs: {
        Row: {
          id: string;
          simulation_id: string;
          provider: 'openai' | 'gemini';
          model: string;
          prompt: string;
          response_data: any;
          status: 'success' | 'error';
          error_message: string | null;
          processing_time: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          simulation_id: string;
          provider: 'openai' | 'gemini';
          model: string;
          prompt: string;
          response_data: any;
          status: 'success' | 'error';
          error_message?: string | null;
          processing_time: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          simulation_id?: string;
          provider?: 'openai' | 'gemini';
          model?: string;
          prompt?: string;
          response_data?: any;
          status?: 'success' | 'error';
          error_message?: string | null;
          processing_time?: number;
          created_at?: string;
        };
      };
      prompt_templates: {
        Row: {
          id: string;
          name: string;
          description: string;
          template: string;
          category: string;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          description: string;
          template: string;
          category: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          description?: string;
          template?: string;
          category?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      images: {
        Row: {
          id: string;
          user_id: string;
          file_path: string;
          file_name: string;
          file_size: number;
          mime_type: string;
          width: number;
          height: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          file_path: string;
          file_name: string;
          file_size: number;
          mime_type: string;
          width: number;
          height: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          file_path?: string;
          file_name?: string;
          file_size?: number;
          mime_type?: string;
          width?: number;
          height?: number;
          created_at?: string;
        };
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}
