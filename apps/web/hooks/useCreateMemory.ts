import { DocMetadataSchema, NoteSchema, VideoTweetLinkData } from "@repo/common/config";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { addDocumentMemory, addNoteMemory, addVideoTweetLinkMemory } from "actions/content";
import { queryKeys } from "lib/queryKeys";

export function useCreateVTKMemory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      data,
    }: {
      data: VideoTweetLinkData;
    }) => {
      const response = await addVideoTweetLinkMemory(data);
      if (!response.success) {
        throw new Error(response.error);
      }

      return response;
    },

    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.memories });

      queryClient.invalidateQueries({ queryKey: queryKeys.tags });
    },
  });
}

export function useCreateNoteMemory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      data,
    }: {
      data: NoteSchema;
    }) => {
      const response = await addNoteMemory(data);
      if (!response.success) {
        throw new Error(response.error);
      }

      return response;
    },

    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.memories });

      queryClient.invalidateQueries({ queryKey: queryKeys.tags });
    },
  });
}

export function useCreateDocumentMemory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      data,
      key
    }: {
      data: DocMetadataSchema;
      key: string
    }) => {
      const response = await addDocumentMemory(data, key);
      if (!response.success) {
        throw new Error(response.error);
      }

      return response;
    },

    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.memories });

      queryClient.invalidateQueries({ queryKey: queryKeys.tags });
    },
  });
}


