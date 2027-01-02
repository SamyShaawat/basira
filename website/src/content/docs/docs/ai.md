---
title: AI, chat and summary
description: What a model gets, and where your images go.
---

:::caution
AI text is for education only. It can be wrong and is not a diagnosis. It has been tried by hand with one real model on a PC (LFM3-VL 2B in Ollama) and synthetic images; how good its text is was not judged. It has not been tried with a real cloud provider. The tests use stand-ins.
:::

## Choose a model

- **On your PC:** choose the provider Ollama. You install Ollama yourself. The Local models window downloads a model and shows what is installed.
- **From a provider:** OpenAI, Gemini, Claude and OpenRouter, each with your own API key.
- **Your own server:** Custom uses a server that offers OpenAI's chat completions.

## Where your images go

With a model on your PC they stay on it. With a cloud provider or your own server, the pictures and your words leave this computer. Nothing of a study is sent until you start an analysis, ask in Chat or create a summary.

- No DICOM file, file name, path, series description, modality or UID is sent with a picture, a question or a summary.
- The patient's name, ID and birth date are sent only while you tick their box in Settings, off by default. Then they go with each analysis, chat question and summary, also to a model on your PC. They do not go with the list of series, the size request of approximate sizes, Test model or a key test.
- An answer can repeat them. Such observations and answers go along with a later summary or chat question, also after you untick the box.
- A cloud provider handles what it gets by its own terms. OpenAI, Gemini and OpenRouter are asked not to store it, and OpenRouter to use only hosts that do not collect it.
- Text drawn into a picture is part of the picture that is sent.
- "Let AI choose the series" first sends the list of series: modality, description and number of images. Descriptions are free text and can hold names.

## Analysis

The model describes the images one at a time: the one on the screen, a sample of a series, a whole series or a whole study. Each observation is marked unverified. Stop ends a run and keeps what is finished.

## Chat

The model gets no image unless "Include the image on screen" is ticked. Answers begin with "Informational note only (unverified):".

## Summary and export

The model combines the observations and your measurements into a short draft, which you can edit. Export it as PDF, Word, HTML or plain text, or print it. Every page carries a non-diagnostic notice.
