-- "Enter your own question" tasks: the learner's own prompt is stored with their answer.
alter table task_submissions add column custom_prompt text;
