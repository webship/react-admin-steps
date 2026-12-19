import {
    BulkDeleteButton,
    Create,
    DataTable,
    DateField,
    DateInput,
    Edit,
    List,
    ReferenceField,
    ReferenceInput,
    SelectInput,
    SimpleForm,
    TextInput,
    required,
} from 'react-admin';

// The comments are deleted after a confirmation (pessimistic): the server answers before the list changes.
export const CommentList = () => (
    <List sort={{ field: 'created_at', order: 'DESC' }}>
        <DataTable rowClick="edit" bulkActionButtons={<BulkDeleteButton mutationMode="pessimistic" />}>
            <DataTable.Col source="author" />
            <DataTable.Col source="body" />
            <DataTable.Col source="post_id" label="Post">
                <ReferenceField source="post_id" reference="posts" link="show" />
            </DataTable.Col>
            <DataTable.Col source="created_at" label="Written on" field={DateField} />
        </DataTable>
    </List>
);

const CommentForm = () => (
    <SimpleForm>
        <ReferenceInput source="post_id" reference="posts">
            <SelectInput optionText="title" label="Post" validate={required()} />
        </ReferenceInput>
        <TextInput source="author" validate={required()} />
        <TextInput source="body" multiline validate={required()} />
        <DateInput source="created_at" label="Written on" />
    </SimpleForm>
);

export const CommentEdit = () => (
    <Edit mutationMode="pessimistic">
        <CommentForm />
    </Edit>
);

export const CommentCreate = () => (
    <Create redirect="list">
        <CommentForm />
    </Create>
);
